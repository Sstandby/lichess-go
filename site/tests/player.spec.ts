import { expect, test } from '@playwright/test'

const headers = { 'Access-Control-Allow-Origin': '*' }
const hero = { id: 'hero', username: 'Hero', count: { all: 102, win: 4, draw: 98, loss: 0 } }
const time = 1750000000000

function game(index: number, opponent: string, title?: string, winner?: string) {
  const player = { user: { id: hero.id, name: hero.username } }
  const rival = { user: { id: opponent.toLowerCase(), name: opponent, title }, rating: 2450 }
  return {
    id: `game${index}`, createdAt: time - index, winner, perf: 'blitz', rated: true,
    players: index % 2 ? { white: rival, black: player } : { white: player, black: rival },
  }
}

test('a continuation adds older wins without counting the boundary twice', async ({ page }) => {
  const first = Array.from({ length: 100 }, (_, i) => game(i, 'Rival'))
  first[0] = game(0, 'One', 'GM', 'white')
  first[1] = game(1, 'One', 'GM', 'black')
  first[2] = game(2, 'Bot', 'BOT', 'white')
  first[3] = game(3, 'Lost', 'GM', 'white')
  first[99] = game(99, 'Two', 'WIM', 'black')
  let calls = 0
  await page.route('https://lichess.org/**', async route => {
    const url = new URL(route.request().url())
    expect(route.request().headers().authorization).toBeUndefined()
    if (url.pathname.startsWith('/api/user/')) {
      await route.fulfill({ headers, json: hero })
      return
    }
    expect(url.pathname).toBe('/api/games/user/hero')
    const q = url.searchParams
    calls++
    if (calls === 1) {
      expect(q.get('max')).toBe('100')
      expect(q.has('until')).toBe(false)
    } else {
      expect(q.has('max')).toBe(false)
      expect(q.get('until')).toBe(String(time - 98))
    }
    const games = calls === 1 ? first : [first[99], game(100, 'Three', 'LM', 'white'), game(101, 'Rival')]
    await route.fulfill({ headers, contentType: 'application/x-ndjson', body: games.map(g => JSON.stringify(g)).join('\n') })
  })
  await page.goto('./#player')
  await expect(page.getByText('2 opponents · 3 wins')).toBeVisible()
  await page.getByRole('button', { name: 'Games against One' }).click()
  await expect(page.locator('.victory')).toHaveCount(2)
  await expect(page.locator('.victory').first()).toHaveAttribute('href', 'https://lichess.org/game0/white')
  await expect(page.locator('.victory').last()).toHaveAttribute('href', 'https://lichess.org/game1/black')
  const chart = page.getByRole('group', { name: 'Wins by title' })
  const gm = chart.getByRole('button', { name: 'GM, 2 wins' })
  await gm.click()
  await expect(page.getByLabel('Filter by title')).toHaveValue('GM')
  await expect(page.locator('.rival')).toHaveCount(1)
  await gm.click()
  await expect(page.locator('.rival')).toHaveCount(2)
  await page.getByLabel('Filter by title').selectOption('GM')
  await expect(page.locator('.rival')).toHaveCount(1)
  await page.getByLabel('Filter by title').selectOption('')
  await page.getByRole('button', { name: 'Scan full history' }).click()
  await expect(page.getByText('3 opponents · 4 wins')).toBeVisible()
  await expect(chart.getByRole('button', { name: 'LM, 1 win' })).toBeVisible()
  await expect(page.getByRole('status')).toContainText('Full history · 102 checked')
  await page.getByLabel('Filter opponents').fill('three')
  await expect(page.locator('.rival')).toHaveCount(1)
  await expect(page.getByRole('link', { name: /Three/ })).toHaveAttribute('href', 'https://lichess.org/@/three')
  expect(calls).toBe(2)
})

test('an incomplete export is resumable and changing players resets the results', async ({ page }) => {
  let resumed = false
  await page.route('https://lichess.org/**', async route => {
    const url = new URL(route.request().url())
    if (url.pathname === '/api/user/DrNykterstein') return route.fulfill({ headers, json: hero })
    if (url.pathname === '/api/user/other') return route.fulfill({ headers, json: { id: 'other', username: 'Other' } })
    if (url.pathname === '/api/games/user/other') return route.fulfill({ headers, status: 404 })
    resumed = url.searchParams.has('until')
    const record = resumed ? game(1, 'Two', 'FM', 'black') : game(0, 'One', 'GM', 'white')
    await route.fulfill({ headers, contentType: 'application/x-ndjson', body: JSON.stringify(record) + (resumed ? '\n' : '\ninvalid') })
  })
  await page.goto('./#player')
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.getByText('1 opponent · 1 win')).toBeVisible()
  await page.getByRole('button', { name: 'Resume scan' }).click()
  await expect(page.getByText('2 opponents · 2 wins')).toBeVisible()
  expect(resumed).toBe(true)
  await page.getByLabel('Lichess username').fill('https://lichess.org/@/other')
  await page.getByRole('button', { name: 'Look up' }).click()
  await expect(page.getByRole('alert')).toContainText('game archive')
  await expect(page.getByText('2 opponents · 2 wins')).toHaveCount(0)
  await expect(page.getByText('0 opponents · 0 wins')).toHaveCount(0)
})

test('pausing an archive request preserves the last completed batch for the next scan', async ({ page }) => {
  const recent = Array.from({ length: 100 }, (_, i) => game(i, 'Rival'))
  recent[0] = game(0, 'One', 'GM', 'white')
  const cursors: string[] = []
  await page.route('https://lichess.org/**', async route => {
    const url = new URL(route.request().url())
    if (url.pathname.startsWith('/api/user/')) return route.fulfill({ headers, json: hero })
    const until = url.searchParams.get('until')
    if (until) {
      cursors.push(until)
      // Keep the first full export pending until the player pauses it.
      if (cursors.length === 1) return
    }
    const games = until ? [recent[99], game(100, 'Two', 'FM', 'white')] : recent
    await route.fulfill({ headers, contentType: 'application/x-ndjson', body: games.map(g => JSON.stringify(g)).join('\n') })
  })
  await page.goto('./#player')
  await page.getByRole('button', { name: 'Scan full history' }).click()
  await expect.poll(() => cursors.length).toBe(1)
  await page.getByRole('button', { name: 'Pause' }).click()
  await expect(page.getByRole('status')).toContainText('Paused · 100 checked')
  await expect(page.getByText('1 opponent · 1 win')).toBeVisible()
  await page.getByRole('button', { name: 'Resume scan' }).click()
  await expect(page.getByRole('status')).toContainText('Full history · 101 checked')
  await expect(page.getByText('2 opponents · 2 wins')).toBeVisible()
  expect(cursors).toEqual([String(time - 98), String(time - 98)])
})
