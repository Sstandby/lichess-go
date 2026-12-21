import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import type { ExportGame } from '../src/features/insights/game'
import { expect, test, type Page } from '@playwright/test'

const headers = { 'Access-Control-Allow-Origin': '*' }
const game = {
  id: 'abcdefgh', status: 'mate', variant: 'standard', speed: 'blitz', winner: 'black',
  createdAt: 1700000000000, lastMoveAt: 1700000120000, moves: 'f3 e5 g4 Qh4#',
  players: { white: { user: { id: 'riley' }, rating: 1710 }, black: { user: { id: 'guest' }, rating: 1750 } },
  clocks: [18000, 18000, 16000, 17700], clock: { initial: 180, increment: 0 },
  analysis: [{ eval: 0 }, { eval: 330 }, { mate: -1, best: 'e2e4', judgment: { name: 'Blunder' } }],
}

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

test('all sample reports fit a phone and run without a Lichess request', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  const requests: string[] = []
  await page.route(/https:\/\/(explorer\.)?lichess\.org\//, route => {
    requests.push(route.request().url())
    return route.abort()
  })
  await page.goto('./#insights')
  await expect(page.locator('.ins-summary')).toContainText('Sample archive', { timeout: 20000 })
  await expect(page.locator('.ins-kpi')).toContainText('200')
  const reports = page.getByRole('group', { name: 'Insight reports' }).getByRole('button')
  await expect(reports).toHaveCount(14)
  for (const report of await reports.all()) {
    await report.click()
    await expect(report).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.ins-panel h2')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth), await report.innerText()).toBe(360)
  }
  await button(page, 'Piece heatmap').click()
  await button(page, 'Bishop').click()
  await expect(page.locator('.ins-heat')).toHaveCount(2)
  await page.getByLabel('Map events').selectOption('lost')
  await expect(page.locator('.ins-heat')).toHaveCount(1)
  await button(page, 'Chess DNA').click()
  const download = page.waitForEvent('download')
  await button(page, 'Save card').click()
  expect((await download).suggestedFilename()).toBe('thibault-chess-dna.png')
  expect(requests).toEqual([])
})

test('weaknesses links a difficult opening to its variation, games and practice position', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto('./#insights?view=weaknesses')
  const review = page.locator('.opening-review')
  await expect(review.locator('h3')).toHaveText("King's Gambit Accepted", { timeout: 15000 })
  await expect(review.locator('.opening-score strong')).toHaveText('25%')
  await expect(review).toContainText('12 losses')
  await expect(review).toContainText('6 of 7 analyzed openings')
  await button(page, 'Variations').click()
  await expect(review.locator('h3')).toHaveText("C34 · King's Gambit Accepted: Becker Defense")
  await expect(review).toContainText('Small sample')
  await button(page, 'View games').click()
  await expect(page.locator('.opening-extra .ins-list a')).toHaveCount(3)
  await expect(page.locator('.opening-extra .ins-list a').first()).toHaveAttribute('href', /lichess.org\/PdWk045b\/white#\d+/)
  await button(page, 'Back to results').click()
  await button(page, 'Previous move').click()
  await expect(button(page, 'Practice reply')).toBeDisabled()
  await button(page, 'Next move').click()
  await button(page, 'Practice reply').click()
  await expect(page.locator('.opening-extra .board-title')).toContainText('White to move · 4')
  await button(page, 'd2, White pawn').click()
  await button(page, 'd4, empty').click()
  await expect(page.locator('.ins-response')).toContainText('Original move')
  await button(page, 'Back to results').click()
  await page.getByLabel('Search opening results').fill('C01')
  await expect(review.locator('h3')).toContainText('French Defense')
  await expect(review.locator('.opening-score strong')).toHaveText('37.5%')
  await page.getByLabel('Search opening results').clear()
  await button(page, 'Black').click()
  await expect(review.locator('h3')).toContainText('Austrian Defense')
  await page.getByLabel('Minimum games per group').selectOption('10')
  await expect(page.locator('.opening-focus')).toContainText('No groups')
  await page.getByLabel('Include other results').check()
  await expect(review.locator('h3')).toContainText('Alapin Variation')
  await button(page, 'Recurring problems').click()
  const errors = page.locator('.weaknesses .ins-row').filter({ hasText: 'Middlegame errors' })
  await errors.locator('summary').click()
  await expect(errors.locator('.ins-list a').first()).toHaveAttribute('href', /\/black#\d+/)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
})

test('weaknesses uses exact moves without opening names or evaluations and reuses the same export', async ({ page }) => {
  let requests = 0
  await page.route('https://lichess.org/api/games/user/**', route => {
    requests++
    const records = Array.from({ length: 6 }, (_, i) => ({
      ...game, id: 'line' + i, analysis: undefined, moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3 d6',
      status: 'resign', speed: i < 3 ? 'blitz' : 'rapid', winner: i < 3 ? 'black' : 'white',
    }))
    return route.fulfill({ headers, contentType: 'application/x-ndjson', body: records.map(g => JSON.stringify(g)).join('\n') })
  })
  await page.goto('./#insights?player=Riley&view=weaknesses&speed=all')
  await expect(button(page, 'Move orders')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.opening-focus')).toContainText('No groups')
  const controls = page.getByRole('group', { name: 'Report time control' })
  await controls.getByRole('button', { name: /Blitz/ }).click()
  await expect(page.locator('.opening-verdict h3')).toHaveText('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5')
  await expect(page.locator('.opening-verdict')).toContainText('No opening evaluations')
  await expect(page.locator('.weaknesses')).toContainText('No engine analysis')
  await page.getByLabel('Opponent move number').selectOption('5')
  await expect(page.locator('.opening-focus')).toContainText('No game reached this move')
  await button(page, 'Openings').click()
  await expect(page.locator('.opening-focus')).toContainText('No opening names available')
  await controls.getByRole('button', { name: /Rapid/ }).click()
  await expect(page.locator('.opening-focus')).toContainText('No groups')
  expect(requests).toBe(1)
})

test('a single export powers losses, practice, review scheduling and live opening search', async ({ page }) => {
  let exports = 0
  await page.route('https://lichess.org/api/games/user/**', route => {
    const req = route.request()
    const url = new URL(req.url())
    expect(url.pathname).toBe('/api/games/user/Riley')
    expect(url.searchParams.get('perfType')).toBe('blitz')
    expect(url.searchParams.get('max')).toBe('500')
    expect(url.searchParams.get('clocks')).toBe('true')
    expect(url.searchParams.get('evals')).toBe('true')
    expect(Number(url.searchParams.get('until'))).toBeLessThan(Date.now() - 89 * 86400000)
    expect(url.searchParams.has('until')).toBe(true)
    expect(req.headers().authorization).toBeUndefined()
    exports++
    const records = [game, game, { ...game, id: 'bad', moves: 'z9' }, { ...game, id: 'other', speed: 'rapid' }]
    return route.fulfill({ headers, contentType: 'application/x-ndjson', body: records.map(g => JSON.stringify(g)).join('\n') })
  })
  await page.goto('./#insights?player=Riley&limit=500&older=1')
  await expect(page.locator('.ins-kpi')).toContainText('Games1')
  await expect(page.getByText(/1 incomplete/)).toBeVisible()
  await button(page, 'Turning points').click()
  await page.locator('.ins-row summary').click()
  await expect(page.locator('.ins-list a')).toHaveAttribute('href', 'https://lichess.org/abcdefgh/white#3')
  await button(page, 'Blind spots').click()
  await button(page, 'e2, White pawn').click()
  await button(page, 'e4, empty').click()
  await expect(page.getByText(/matches the engine/)).toBeVisible()
  await expect(page.getByText(/Next review/)).toBeVisible()
  await button(page, 'Predict a move').click()
  await button(page, 'g2, White pawn').click()
  await button(page, 'g4, empty').click()
  await expect(page.getByText('Same move as before')).toBeVisible()
  await button(page, 'Blind spots').click()
  await expect(page.getByText(/No more reviews/)).toBeVisible()
  await button(page, 'Opening DNA').click()
  await page.locator('.ins-tree button').first().click()
  await page.getByRole('link', { name: 'Find live games' }).click()
  await expect(page.getByLabel('PGN moves')).toHaveValue('f3')
  await expect(button(page, 'Blitz')).toHaveAttribute('aria-pressed', 'true')
  expect(exports).toBe(1)
})

test('an unannotated position can be evaluated by the local Stockfish worker', async ({ page }) => {
  await page.route('https://lichess.org/**', route => route.fulfill({
    headers, body: JSON.stringify({ ...game, analysis: undefined }),
  }))
  await page.goto('./#insights?player=riley&view=predict')
  await button(page, 'g2, White pawn').click()
  await button(page, 'g4, empty').click()
  await button(page, 'Ask Stockfish').click()
  await expect(page.locator('.ins-response dd').last()).toHaveText(/^[a-hNBRQK]/, { timeout: 20000 })
})

test('optional sign-in preserves the requested view and keeps the token out of storage', async ({ page }) => {
  let exchanged = 0
  await page.route('https://lichess.org/oauth?**', route => {
    const query = new URL(route.request().url()).searchParams
    expect(query.get('code_challenge_method')).toBe('S256')
    expect(query.has('scope')).toBe(false)
    const callback = query.get('redirect_uri') + '?state=' + query.get('state') + '&code=sample'
    return route.fulfill({ contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(callback)})</script>` })
  })
  await page.route('https://lichess.org/api/token', route => {
    if (route.request().method() === 'DELETE') return route.fulfill({ headers, status: 204 })
    exchanged++
    expect(route.request().postData()).toContain('code_verifier=')
    return route.fulfill({ headers, json: { access_token: 'test-session', token_type: 'Bearer', expires_in: 300 } })
  })
  await page.route('https://lichess.org/api/games/user/**', route => {
    if (!route.request().headers().authorization) return route.fulfill({ headers, status: 404 })
    expect(route.request().headers().authorization).toBe('Bearer test-session')
    expect(new URL(route.request().url()).searchParams.has('max')).toBe(false)
    return route.fulfill({ headers, body: JSON.stringify(game) })
  })
  await page.route('https://explorer.lichess.org/**', route => {
    const req = route.request()
    expect(req.headers().authorization).toBe('Bearer test-session')
    expect(new URL(req.url()).searchParams.get('ratings')).toBe('1600')
    return route.fulfill({ headers, json: { white: 4, black: 4, draws: 2, moves: [{ san: 'e4', white: 3, black: 2, draws: 1 }] } })
  })
  await page.goto('./#insights?player=riley&view=openings&limit=all')
  await expect(page.getByRole('alert')).toContainText('archive')
  await button(page, 'Sign in with Lichess').click()
  await expect(page.locator('.ins-panel h2')).toHaveText('Opening DNA')
  expect(exchanged).toBe(1)
  await expect(page.getByLabel('Game limit')).toHaveValue('all')
  expect(new URL(page.url()).search).toBe('')
  expect(await page.evaluate(() => JSON.stringify([sessionStorage, localStorage]))).not.toContain('test-session')
  await page.locator('.ins-explorer button').first().click()
  await expect(page.locator('.ins-explorer')).toContainText('60%')
  await button(page, 'Disconnect Lichess').click()
  await expect(button(page, 'Sign in with Lichess')).toBeVisible()
})

test('all games streams past 500 and filters the archive by time control without a second export', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  let exports = 0
  await page.route('https://lichess.org/api/games/user/**', route => {
    exports++
    const params = new URL(route.request().url()).searchParams
    expect(params.has('max')).toBe(false)
    expect(params.has('until')).toBe(false)
    expect(params.get('perfType')?.split(',').sort()).toEqual(['blitz', 'bullet', 'classical', 'correspondence', 'rapid', 'ultraBullet'])
    const records = Array.from({ length: 607 }, (_, i) => ({
      ...game, id: 'game' + i, createdAt: game.createdAt - i * 86400000, speed: i % 2 ? 'rapid' : 'blitz',
    }))
    records.push(records[0], { ...records[1], id: 'invalid', moves: 'z9' })
    return route.fulfill({ headers, contentType: 'application/x-ndjson', body: records.map(g => JSON.stringify(g)).join('\n') })
  })
  await page.goto('./#insights')
  await page.getByLabel('Lichess username').fill('Riley')
  await page.getByLabel('Time control', { exact: true }).selectOption({ label: 'All time controls' })
  await page.getByLabel('Game limit').selectOption({ label: 'All games' })
  await expect(page.locator('.ins-scope')).toContainText('All completed standard games')
  await button(page, 'Analyze').click()
  await expect(page.locator('.ins-kpi')).toContainText('Games607', { timeout: 15000 })
  await expect(page.getByText(/1 incomplete/)).toBeVisible()
  await expect(page).toHaveURL(/speed=all&limit=all/)
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
  await button(page, 'Progress').click()
  await expect(page.locator('.ins-panel')).toContainText('last 303 games against the previous 304')
  await button(page, 'Time management').click()
  await page.getByLabel('Timeline page').selectOption('6')
  await expect(page.getByLabel('Game timeline').locator('option')).toHaveCount(7)
  await button(page, 'Opening DNA').click()
  await page.locator('.ins-tree button').first().click()
  await expect(page.locator('.ins-tree button').first()).toContainText('e5')
  await expect(page.locator('.ins-explorer')).toContainText('Select one report time control')
  const controls = page.getByRole('group', { name: 'Report time control' })
  await controls.getByRole('button', { name: /Rapid.*303/ }).click()
  await expect(page.locator('.ins-kpi')).toContainText('Games303')
  await expect(page.locator('.ins-explorer')).toContainText('rapid')
  await controls.getByRole('button', { name: /Blitz.*304/ }).click()
  await expect(page.locator('.ins-kpi')).toContainText('Games304')
  await controls.getByRole('button', { name: /All.*607/ }).click()
  await expect(page.locator('.ins-kpi')).toContainText('Games607')
  expect(exports).toBe(1)
})

test('a long export can be canceled or stopped with a clearly labeled partial report', async ({ page }) => {
  await page.addInitScript(record => {
    const original = window.fetch
    window.fetch = (input, init) => {
      const url = input instanceof Request ? input.url : String(input)
      if (!url.includes('lichess.org/api/games/user/')) return original(input, init)
      const stream = new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode(JSON.stringify(record) + '\n'))
          init?.signal?.addEventListener('abort', () => controller.close())
        },
      })
      return Promise.resolve(new Response(stream, { headers: { 'Content-Type': 'application/x-ndjson' } }))
    }
  }, game)
  await page.goto('./#insights?player=Riley&limit=all')
  await expect(page.getByRole('status')).toContainText('1 game ready')
  await button(page, 'Cancel analysis').click()
  await expect(page.locator('.ins-loading')).toHaveCount(0)
  await expect(page.locator('.ins-panel')).toHaveCount(0)
  await expect(page.getByRole('alert')).toHaveCount(0)
  await button(page, 'Analyze').click()
  await button(page, 'Use results so far').click()
  await expect(page.getByRole('alert')).toContainText('Partial history')
  await expect(page.locator('.ins-kpi')).toContainText('Games1')
})

test('an invalid record after a valid game never turns into a complete history', async ({ page }) => {
  await page.route('https://lichess.org/api/games/user/**', route => {
    const params = new URL(route.request().url()).searchParams
    expect(params.get('perfType')).toBe('blitz')
    expect(params.has('max')).toBe(false)
    expect(params.has('until')).toBe(true)
    return route.fulfill({ headers, contentType: 'application/x-ndjson', body: JSON.stringify(game) + '\nnot-json\n' })
  })
  await page.goto('./#insights?player=Riley&limit=all&older=1')
  await expect(page.getByRole('alert')).toContainText('Partial history')
  await expect(page.locator('.ins-kpi')).toContainText('Games1')
})

test('the full history guide opens both controls without exporting a player automatically', async ({ page }) => {
  const requests: string[] = []
  await page.route('https://lichess.org/api/games/user/**', route => {
    requests.push(route.request().url())
    return route.abort()
  })
  await page.goto('./#playground/analyze-your-entire-history')
  await page.getByRole('link', { name: 'All time controls and All games', exact: true }).click()
  await expect(page.getByLabel('Game limit')).toHaveValue('all')
  await expect(page.getByLabel('Time control', { exact: true })).toHaveValue('all')
  await expect(page.getByLabel('Games older than 90 days')).not.toBeChecked()
  await expect(page.locator('.ins-summary')).toContainText('Sample archive', { timeout: 15000 })
  await expect(page).toHaveURL(/speed=all&limit=all/)
  expect(requests).toEqual([])
})

test('Stockfish checks an actual sacrifice and replays the game and both engine choices', async ({ page }) => {
  await page.goto('./#insights?view=brilliants')
  await button(page, 'Check move').click()
  await expect(page.locator('.board-mark')).toHaveText('!!', { timeout: 20000 })
  await expect(page.locator('.brilliant-replay h3')).toHaveText('18. Bxb7+!!')
  await expect(button(page, 'Advantage 1')).toBeEnabled()
  await expect(button(page, 'Brilliant 1')).toBeEnabled()
  await expect(page.getByRole('link', { name: 'Open game', exact: true })).toHaveAttribute('href', 'https://lichess.org/9Qtj3lw7/white#35')
  await button(page, 'Next move').click()
  await expect(page.locator('.playback')).toContainText('18... Nxb7')
  await expect(page.locator('.board-mark')).toHaveCount(0)
  await page.getByRole('button', { name: /Next best/ }).click()
  await expect(page.locator('.playback')).toContainText('18. Qc3')
  await page.getByRole('button', { name: /^Best/ }).click()
  await expect(page.locator('.board-mark')).toHaveText('!!')
  await page.getByRole('button', { name: /Scan remaining/ }).click()
  await button(page, 'Stop scan').click()
  await expect(page.getByRole('button', { name: /Scan remaining/ })).toBeVisible()
  await button(page, 'Chess DNA').click()
  await button(page, 'Brilliant moves').click()
  await expect(page.locator('.board-mark')).toHaveText('!!')
  await expect(page.getByRole('alert')).toHaveCount(0)
})

async function sacrificeArchive(page: Page, ids: string[], rapid?: string) {
  const sample: ExportGame[] = JSON.parse(gunzipSync(readFileSync('src/features/insights/thibault.json.gz')).toString())
  const games = sample.filter(g => ids.includes(g.id))
  if (rapid) games.find(g => g.id === rapid)!.speed = 'rapid'
  await page.route('https://lichess.org/api/games/user/**', route => route.fulfill({
    headers, contentType: 'application/x-ndjson', body: games.map(g => JSON.stringify(g)).join('\n'),
  }))
}

test('a blunder outside the top two lines has its own evaluation and playable defense', async ({ page }) => {
  await sacrificeArchive(page, ['PdWk045b'])
  await page.goto('./#insights?player=thibault&view=brilliants')
  await button(page, 'Check move').click()
  await expect(page.locator('.board-mark')).toHaveText('??', { timeout: 20000 })
  await button(page, 'Blunders 1').click()
  await expect(button(page, 'Advantage 0')).toBeDisabled()
  await expect(page.locator('.brilliant-replay')).toContainText('29.6 percentage points')
  await expect(page.getByRole('button', { name: /^Played/ })).toContainText('-5.20')
  await page.getByRole('button', { name: /^Defense/ }).click()
  await expect(page.locator('.playback')).toContainText('29...')
  await expect(page.locator('.board-mark')).toHaveCount(0)
  await page.getByRole('button', { name: /^Best/ }).click()
  await expect(page.locator('.playback')).toContainText('29. Bxg6')
})

test('a quarter of sacrifices with an advantage earns Sons of Tal in the selected games', async ({ page }) => {
  await sacrificeArchive(page, ['9Qtj3lw7', 'XGmiiran', 'L4Pn8kIB', 'OXeMW0Vq', 'jrgU3o38', '6FtRa03M', 'cNZpfQbg', 'Wosa0W14'], 'XGmiiran')
  await page.goto('./#insights?player=thibault&view=personality&speed=all')
  await expect(page.locator('.tal-rate strong')).toHaveText('—')
  await button(page, 'Check sacrifices').click()
  await button(page, 'Scan all (8)').click()
  await expect(page.locator('.brilliant-summary')).toContainText('8 / 8 checked', { timeout: 20000 })
  await button(page, 'Advantage 2').click()
  await expect(page.locator('.brilliant-list button')).toHaveCount(2)
  await button(page, 'Sons of Tal earned · View chess personality').click()
  await expect(page.locator('.personality-art h3')).toHaveText('Sons of Tal')
  await expect(page.locator('.tal-rate strong')).toHaveText('25%')
  await expect(page.locator('.personality-evidence')).toContainText('2 of 8 sacrifices')
  const download = page.waitForEvent('download')
  await button(page, 'Save card').click()
  const card = await download
  expect(card.suggestedFilename()).toBe('thibault-chess-personality.png')
  const png = readFileSync(await card.path())
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630])
  const controls = page.getByRole('group', { name: 'Report time control' })
  await controls.getByRole('button', { name: /Rapid/ }).click()
  await expect(page.locator('.sacrifice-stats')).toContainText('1 / 1 checked')
  await expect(page.locator('.sacrifice-stats')).toContainText('at least 8')
  await expect(page.locator('.personality-art h3')).toHaveText('Mixed style')
  await controls.getByRole('button', { name: /All/ }).click()
  await button(page, 'Chess DNA').click()
  await expect(page.locator('.ins-hero h2')).toHaveText('Sons of Tal')
})

test('The Blunderfather fits a phone and counts blunders from both sides of the board', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await sacrificeArchive(page, ['PdWk045b', 'APk2FWn6', 'MXgtmGVv', 'cPhhx35g', 'L4Pn8kIB', 'OXeMW0Vq', 'jrgU3o38', '6FtRa03M'])
  await page.goto('./#insights?player=thibault&view=brilliants')
  await button(page, 'Scan all (8)').click()
  await expect(page.locator('.brilliant-summary')).toContainText('8 / 8 checked', { timeout: 20000 })
  await button(page, 'Blunders 4').click()
  await expect(page.locator('.brilliant-list button')).toHaveCount(4)
  await button(page, 'The Blunderfather earned · View chess personality').click()
  const title = page.locator('.personality-art h3')
  await expect(title).toHaveText('The Blunderfather')
  await expect(page.locator('.blunder-rate strong')).toHaveText('50%')
  await expect(page.locator('.personality-evidence')).toContainText('4 of 8 sacrifices')
  expect(await title.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
})
