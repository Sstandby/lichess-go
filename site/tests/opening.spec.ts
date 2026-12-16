import { test, expect } from '@playwright/test'

const cors = { 'Access-Control-Allow-Origin': '*' }

test('a PGN stays local and the Go client compares unique TV games', async ({ page }) => {
  const channels: string[] = []
  const sample = {
    id: 'testgame', speed: 'blitz', variant: 'standard', status: 'started',
    moves: 'e4 c5 Nf3 d6 d4', players: { white: { user: { name: 'White' }, rating: 1850 }, black: {} },
  }
  await page.route('https://lichess.org/**', async route => {
    const request = route.request()
    const url = new URL(request.url())
    expect(request.method()).toBe('GET')
    expect(request.headers().authorization).toBeUndefined()
    expect(request.headers().accept).toBe('application/x-ndjson')
    expect(Object.fromEntries(url.searchParams)).toEqual({ nb: '30', moves: 'true', clocks: 'false' })
    channels.push(url.pathname)
    await route.fulfill({
      headers: cors, contentType: 'application/x-ndjson',
      body: [sample, { ...sample, id: 'other', moves: 'd4 d5' }].map(game => JSON.stringify(game)).join('\n'),
    })
  })
  await page.goto('./')
  const editor = page.getByLabel('PGN moves')
  await editor.fill('1.e4 c5 {private note} 2.Nf3 d6')
  await expect(page.getByText('Sicilian Defense', { exact: true }).filter({ visible: true })).toBeVisible()
  await expect(page.locator('.board img')).toHaveCount(32)
  expect(channels).toEqual([])
  await page.getByRole('button', { name: 'Search games' }).click()
  await expect(page.getByText('1 of 2 games checked')).toBeVisible()
  expect(channels).toEqual(['/api/tv/bullet', '/api/tv/blitz', '/api/tv/rapid', '/api/tv/classical'])
  await expect(page.getByRole('link', { name: /Anonymous/ })).toHaveAttribute('href', 'https://lichess.org/testgame')
  await editor.fill('1. e4 e5 2. e6')
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Search games' })).toBeDisabled()
  await expect(page.getByText('1 of 2 games checked')).toHaveCount(0)
  await page.getByLabel('Load example').selectOption({ label: 'Italian Game' })
  await page.getByRole('button', { name: 'Rapid' }).click()
  await editor.press('Control+Enter')
  await expect(page.getByText(/No matches in 2/)).toBeVisible()
  expect(channels.slice(4)).toEqual(['/api/tv/rapid'])
})

test('a 429 stops the search and the shared client enforces the cooldown', async ({ page }) => {
  let requests = 0
  await page.route('https://lichess.org/**', async route => {
    requests++
    await route.fulfill({ status: 429, headers: cors, body: 'Slow down' })
  })
  await page.goto('./')
  await page.getByRole('button', { name: 'Search games' }).click()
  await expect(page.getByRole('alert')).toHaveText(/rate limit/)
  await page.getByRole('link', { name: 'Player lookup' }).click()
  await expect(page.getByRole('alert')).toHaveText(/rate limit/)
  expect(requests).toBe(1)
})
