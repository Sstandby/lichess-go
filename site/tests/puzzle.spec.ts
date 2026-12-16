import { expect, test } from '@playwright/test'

const headers = { 'Access-Control-Allow-Origin': '*' }
const game = { id: 'source', pgn: 'e4 e5', players: [{ color: 'white', name: 'White', rating: 1800 }] }
const puzzle = { id: 'abcde', rating: 1350, plays: 4210, themes: ['middlegame'], solution: ['g1f3', 'b8c6', 'f1b5'] }

test('a player can try moves, use a hint and solve the daily puzzle without submitting anything', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const calls: string[] = []
  await page.route('https://lichess.org/**', route => {
    calls.push(route.request().url())
    return route.fulfill({ headers, json: { game, puzzle } })
  })
  await page.goto('./#puzzle')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await expect(page.getByText('White to move')).toBeVisible()
  await button('g1, White knight').click()
  await button('h3, empty').click()
  await expect(page.getByRole('status')).toContainText('Try again')
  await button('Hint').click()
  await expect(button('g1, White knight')).toHaveAttribute('aria-pressed', 'true')
  await button('f3, empty').click()
  await expect(page.locator('.playback')).toContainText('2... Nc6')
  await button('f1, White bishop').click()
  await button('b5, empty').click()
  await expect(page.getByRole('status')).toHaveText('Puzzle solved!')
  await button('Try again').click()
  await button('Solution').click()
  await expect(page.getByRole('status')).toHaveText('Reviewing the solution')
  await button('Copy link').click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('https://lichess.org/training/abcde')
  expect(calls).toEqual(['https://lichess.org/api/puzzle/daily'])
})

test('practice uses the selected sample, links to the player’s mistakes and reuses the report', async ({ page }) => {
  const requests: string[] = []
  const games = [
    { id: 'rev1', status: 'draw', moves: 'e4 e5 Nf3', division: { middle: 2 },
      analysis: [{}, { judgment: { name: 'Blunder' } }, { judgment: { name: 'Mistake' } }] },
    { id: 'rev2', status: 'draw', moves: 'e4 e5 Nf3', division: { middle: 2 },
      analysis: [{}, {}, { judgment: { name: 'Blunder' } }] },
    { id: 'rev3', status: 'mate', winner: 'black', moves: 'f3 e5 g4 Qh4#' },
    { id: 'rev4', status: 'draw' },
  ].map(item => ({ ...item, variant: 'standard', players: { white: { user: { id: 'riley' } } } }))
  await page.route('https://lichess.org/**', route => {
    const request = route.request()
    expect(request.headers().authorization).toBeUndefined()
    expect(request.method()).toBe('GET')
    const url = new URL(request.url())
    if (url.pathname === '/api/user/DrNykterstein') return route.fulfill({ headers, json: { id: 'riley', username: 'Riley' } })
    if (url.pathname === '/api/games/user/riley') return route.fulfill({ headers, status: 404 })
    requests.push(url.pathname + (url.searchParams.get('angle') || ''))
    if (url.pathname === '/api/games/user/Riley') {
      expect(url.searchParams.get('max')).toBe('50')
      expect(url.searchParams.get('evals')).toBe('true')
      expect(url.searchParams.get('division')).toBe('true')
      expect(url.searchParams.get('ongoing')).toBe('false')
      return route.fulfill({ headers, contentType: 'application/x-ndjson', body: games.map(g => JSON.stringify(g)).join('\n') })
    }
    return route.fulfill({ headers, json: { game, puzzle: { ...puzzle, id: url.searchParams.get('angle') } } })
  })
  await page.goto('./#player')
  await page.getByRole('link', { name: 'Practice', exact: true }).click()
  await expect(page.getByLabel('Lichess username')).toHaveValue('Riley')
  await page.getByLabel('Recent games').selectOption('50')
  await page.getByRole('button', { name: 'Recommend a puzzle' }).click()
  await expect(page.getByText('Recommended puzzle #middlegame')).toBeVisible()
  await expect(page.getByText('4 checked · 4 standard · 2 analyzed')).toBeVisible()
  await page.getByText('Why this theme?').click()
  await expect(page.getByRole('link', { name: /Mistake · 2. Nf3/ })).toHaveAttribute('href', 'https://lichess.org/rev1/white#3')
  await page.getByRole('button', { name: /Defensive moves/ }).click()
  await expect(page.getByText('Recommended puzzle #defensiveMove')).toBeVisible()
  expect(requests).toEqual(['/api/games/user/Riley', '/api/puzzle/nextmiddlegame', '/api/puzzle/nextdefensiveMove'])
})

test('empty archives, invalid input and unavailable games never produce a spurious recommendation', async ({ page }) => {
  const calls: string[] = []
  await page.route('https://lichess.org/**', route => {
    const path = new URL(route.request().url()).pathname
    calls.push(path)
    if (path.endsWith('/Riley')) return route.fulfill({ headers, body: '', contentType: 'application/x-ndjson' })
    return route.fulfill({ headers, status: 404 })
  })
  await page.goto('./#puzzle?player=bad%2Fname')
  const find = page.getByRole('button', { name: 'Recommend a puzzle' })
  await find.click()
  await expect(page.getByRole('alert')).toContainText('username')
  await page.getByLabel('Lichess username').fill('@Riley')
  await find.click()
  await expect(page.getByRole('status')).toContainText('Too little evidence')
  await page.getByLabel('Lichess username').fill('other')
  await find.click()
  await expect(page.getByRole('alert')).toContainText('game archive')
  await expect(page.getByRole('region', { name: 'Training recommendation' })).toHaveCount(0)
  expect(calls).toEqual(['/api/games/user/Riley', '/api/games/user/other'])
})

test('leaving a pending review cancels it and loads the daily puzzle', async ({ page }) => {
  await page.route('https://lichess.org/**', route => {
    if (route.request().url().includes('/games/user/')) return
    return route.fulfill({ headers, json: { game, puzzle } })
  })
  await page.goto('./#puzzle?player=Riley')
  const pending = page.waitForRequest(request => request.url().includes('/api/games/user/Riley?'))
  await page.getByRole('button', { name: 'Recommend a puzzle' }).click()
  await pending
  await page.getByRole('button', { name: 'Today', exact: true }).click()
  await expect(page.getByText('Today’s puzzle #abcde')).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})
