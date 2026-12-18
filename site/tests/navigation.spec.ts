import { test, expect } from '@playwright/test'

const cors = { 'Access-Control-Allow-Origin': '*' }

test('mobile navigation, board controls, code and other examples', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  await page.route('https://lichess.org/**', async route => {
    const user = { username: 'thibault', id: 'thibault', perfs: { rapid: { rating: 1700, games: 200 } } }
    const puzzle = { game: { pgn: 'e4 e5' }, puzzle: { id: 'test', rating: 1400, solution: ['g1f3', 'b8c6'] } }
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/rating-history')) return route.fulfill({ headers: cors, json: [] })
    if (path.startsWith('/api/games/user/')) {
      await route.fulfill({ headers: cors, contentType: 'application/x-ndjson', body: '' })
      return
    }
    expect(['/api/user/DrNykterstein', '/api/user/thibault', '/api/puzzle/daily']).toContain(path)
    await route.fulfill({ headers: cors, json: path.includes('puzzle') ? puzzle : user })
  })
  await page.goto('./')
  await page.getByRole('button', { name: 'Previous move' }).click()
  await expect(page.locator('.playback')).toContainText('2. Nf3')
  await page.getByRole('button', { name: 'Flip board' }).click()
  await expect(page.locator('.file').first()).toHaveText('h')
  await page.getByRole('button', { name: 'View Go code' }).click()
  await expect(page.getByRole('dialog')).toContainText('client.TV.Games')
  await page.keyboard.press('Escape')
  const menu = page.getByRole('button', { name: 'Toggle navigation' })
  await menu.click()
  await page.getByRole('link', { name: 'Player lookup' }).click()
  await page.getByLabel('Lichess username').fill('@thibault')
  await page.getByRole('button', { name: 'Look up' }).click()
  await expect(page.getByText('1700')).toBeVisible()
  await menu.click()
  await page.getByRole('link', { name: 'Daily puzzle' }).click()
  await page.getByRole('button', { name: 'View Go code' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('client.Puzzles.Daily')
  await dialog.getByRole('button', { name: 'Game review' }).click()
  await expect(dialog).toContainText('client.Games.ByUser')
  await dialog.getByRole('button', { name: 'Theme selection' }).click()
  await expect(dialog).toContainText('missedMateInOne')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Next move' }).click()
  await expect(page.locator('.playback')).toContainText('2. Nf3')
  for (const title of ['Bot events', 'Discord profile', 'Web profiles']) {
    await menu.click()
    await page.getByRole('link', { name: title }).click()
    await expect(page.getByRole('heading', { name: title })).toBeVisible()
    await expect(page.locator('main .source code')).toContainText('github.com/Sstandby/lichess-go')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  }
  await menu.click()
  await page.setViewportSize({ width: 1200, height: 800 })
  await expect(page.getByRole('main')).toBeVisible()
})

test('navigation keeps the opening line and restores the compact sidebar', async ({ page }) => {
  await page.route('https://lichess.org/**', route => route.fulfill({ headers: cors, status: 404 }))
  await page.goto('./')
  const search = page.getByRole('combobox', { name: /Search examples/ })
  const pgn = page.getByLabel('PGN moves')
  const sidebar = page.getByRole('complementary')
  await pgn.fill('1. d4 d5 2. c4')
  await page.getByRole('button', { name: 'Go examples' }).click()
  await expect(sidebar.getByText('Web profiles')).toBeHidden()
  await page.getByRole('button', { name: 'Search examples' }).click()
  await search.fill('OAuth')
  await expect(page.getByRole('option', { name: 'Web profiles' })).toBeVisible()
  await search.press('Escape')
  await page.getByRole('button', { name: 'Collapse sidebar' }).click()
  await expect(page.getByRole('link', { name: 'Opening finder' })).toHaveAttribute('aria-current', 'page')
  await expect(pgn).toHaveValue('1. d4 d5 2. c4')
  await page.reload()
  await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible()
  await page.keyboard.press('/')
  await expect(search).toBeFocused()
  await search.fill('rating')
  await search.press('Enter')
  await expect(page.getByRole('heading', { name: 'Player lookup' })).toBeVisible()
  await expect(search).toBeHidden()
  await page.keyboard.press('Control+k')
  await expect(search).toBeFocused()
  await search.fill('Games.ByUser')
  await expect(page.getByRole('option').first()).toContainText('Games.ByUser')
  await search.press('ArrowDown')
  await expect(page.getByRole('option', { selected: true })).toContainText('Games.ByUserPGN')
  await search.fill('no such command')
  await expect(page.getByRole('dialog').getByRole('status')).toContainText('No results')
  await search.press('Escape')
})

test('the install shortcut copies the release command and the board uses Gioco', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('./')
  await page.getByRole('button', { name: 'Copy install command' }).click()
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('go get github.com/Sstandby/lichess-go@v0.1.0')
  const files = await page.locator('.board img').evaluateAll(images => images.map(node => {
    const img = node as HTMLImageElement
    return img.naturalWidth > 0 ? img.getAttribute('src') : null
  }))
  expect(new Set(files).size).toBe(12)
  expect(files.every(file => file?.startsWith('./pieces/gioco/'))).toBe(true)
  await page.getByRole('link', { name: 'Licenses' }).click()
  await expect(page.locator('body')).toContainText('Gioco chess pieces by sadsnake1')
})

test('the phone command menu works by touch and closes the navigation drawer', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto('./')
  await page.getByRole('button', { name: 'Toggle navigation' }).click()
  await page.getByRole('button', { name: 'Search examples' }).click()
  await page.getByRole('dialog').getByRole('combobox').fill('tactics')
  await page.getByRole('option', { name: 'Daily puzzle' }).click()
  await expect(page.getByRole('heading', { name: 'Daily puzzle' })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('complementary')).toHaveCount(0)
})
