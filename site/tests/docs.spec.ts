import { test, expect } from '@playwright/test'

test('guides, section links and API methods open in the same tab', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('link', { name: 'Docs', exact: true }).click()
  await expect(page.locator('h1')).toHaveText('Quick start')
  await page.getByRole('link', { name: 'Authentication', exact: true }).click()
  await page.getByRole('link', { name: 'bot example', exact: true }).click()
  await expect(page).toHaveURL(/#streaming\/a-bots-event-loop$/)
  const heading = page.locator('#a-bots-event-loop')
  await expect(heading).toBeInViewport()
  await page.reload()
  await expect(heading).toBeInViewport()
  await expect(page.locator('blockquote')).toContainText('permanently converts')
  await expect(page.locator('blockquote')).not.toContainText('[!WARNING]')
  await page.locator('.contents-list').getByText('Game archives').click()
  await page.locator('article').getByRole('link', { name: 'Games.ByUser', exact: true }).click()
  await expect(page.locator('h1')).toHaveText('Games.ByUser')
  expect(page.context().pages()).toHaveLength(1)
})

test('the mobile table of contents and each project guide fit the screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('./#authentication')
  await page.getByRole('button', { name: 'On this page' }).click()
  await page.locator('.contents-list').getByText('Browser sign-in').click()
  await expect(page.locator('#browser-sign-in')).toBeInViewport()
  for (const guide of ['usage', 'streaming', 'errors', 'contributing', 'specification', 'playground']) {
    await page.goto(`./#${guide}`)
    await expect(page.locator('.guide')).toBeVisible()
    await expect(page.locator('a[href*=".md"]')).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth), guide).toBe(360)
  }
})

test('the quick start knight returns on pointer exit and stays still with reduced motion', async ({ page }) => {
  await page.goto('./#docs')
  const board = page.locator('.start-art')
  const knight = board.locator('image')
  await expect(knight).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const home = await knight.boundingBox()

  await board.hover()
  await expect.poll(() => knight.boundingBox()).not.toEqual(home)
  await page.locator('h1').hover()
  await expect.poll(() => knight.boundingBox()).toEqual(home)

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await board.hover()
  expect(await board.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0)
  expect(await knight.boundingBox()).toEqual(home)
})

test('quick start copies a complete program and tries the public request on demand', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  let calls = 0
  await page.route('https://lichess.org/**', async route => {
    expect(route.request().url()).toBe('https://lichess.org/api/puzzle/daily')
    expect(route.request().headers().authorization).toBeUndefined()
    calls++
    await route.fulfill({
      headers: { 'Access-Control-Allow-Origin': '*' },
      json: { puzzle: { id: 'AbC12', rating: 1762 } },
    })
  })
  await page.goto('./#docs')
  const setup = page.locator('.terminal').first()
  await expect(setup).toContainText('go mod init')
  await page.getByRole('button', { name: 'Existing module' }).click()
  await expect(setup.locator('pre')).toHaveText('go get github.com/Sstandby/lichess-go@v0.1.0')
  await page.getByRole('button', { name: 'Copy main.go code' }).click()
  const program = await page.evaluate(() => navigator.clipboard.readText())
  expect(program).toContain('package main')
  expect(program).toContain('client.Puzzles.Daily(ctx)')
  expect(calls).toBe(0)
  await page.getByRole('button', { name: 'Try request' }).click()
  await expect(page.locator('.request-demo a')).toHaveAttribute('href', 'https://lichess.org/training/AbC12')
  await expect(page.locator('.request-demo')).toContainText('Rating 1762')
  expect(calls).toBe(1)
})

test('the bot guide includes its configuration file and links to its stream', async ({ page }) => {
  await page.goto('./#bot')
  await expect(page.locator('.terminal')).toContainText('go run github.com/Sstandby/lichess-go/examples/bot@v0.1.0')
  await page.getByRole('button', { name: 'config.go', exact: true }).click()
  await expect(page.locator('.source code')).toContainText('func loadConfig(')
  await page.getByRole('link', { name: 'Bot.Events' }).click()
  await expect(page.locator('h1')).toHaveText('Bot.Events')
})

test('the examples table links directly to individual methods and web guides', async ({ page }) => {
  await page.goto('./#usage/examples')
  const table = page.locator('article table').first()
  await expect(table).toBeVisible()
  await expect(table.locator('a a')).toHaveCount(0)
  await expect(table.getByRole('link', { name: 'Users.Get' })).toHaveAttribute('href', '#api/Users.Get')
  await table.getByRole('link', { name: 'HTTP handler' }).click()
  await expect(page).toHaveURL(/#web$/)
  await expect(page.locator('main .source')).toContainText('func Profile(')
})
