import { expect, test, type Page } from '@playwright/test'

const headers = { 'Access-Control-Allow-Origin': '*' }
const player = {
  id: 'riley', username: 'Riley', title: 'IM',
  count: { all: 320, win: 180, draw: 15, loss: 105 },
  perfs: { rapid: { games: 220, rating: 1745 }, blitz: { games: 100, rating: 1550, prov: true } },
}
const daily = Array.from({ length: 91 }, (_, i) => {
  const date = new Date(Date.UTC(2023, 11, i + 1))
  return [date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 1655 + i]
})

async function loadProfile(page: Page, history: unknown[], user = player) {
  const requests: string[] = []
  await page.route('https://lichess.org/**', route => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    requests.push(path)
    expect(request.headers().authorization).toBeUndefined()
    if (path === '/api/user/DrNykterstein') return route.fulfill({ headers, json: user })
    if (path === `/api/user/${user.id}/rating-history`) return route.fulfill({ headers, json: history })
    return route.fulfill({ headers, status: 404 })
  })
  await page.goto('./#player')
  await expect(page.getByRole('alert')).toContainText('game archive')
  expect(requests).toEqual(['/api/user/DrNykterstein', `/api/user/${user.id}/rating-history`, `/api/games/user/${user.id}`])
  return requests
}

test('rating ranges, tooltips and formats update locally even when games cannot be exported', async ({ page }) => {
  const requests = await loadProfile(page, [
    { name: 'rapid', points: daily },
    { name: 'blitz', points: [[2024, 0, 15, 1600], [2024, 1, 1, 1550]] },
  ])
  const chart = page.getByRole('region', { name: 'Rating history' })
  await expect(chart).toContainText('91 rated days')
  await expect(chart).toContainText('+90')
  await expect(page.locator('.win-ring')).toContainText('60.0%')
  await page.getByRole('button', { name: 'Last 30' }).click()
  await expect(chart).toContainText('+29')
  const slider = page.getByRole('slider')
  await slider.press('Home')
  await expect(slider).toHaveAttribute('aria-valuetext', 'Jan 31, 2024, rating 1716')
  await slider.press('ArrowRight')
  await expect(slider).toHaveAttribute('aria-valuetext', 'Feb 1, 2024, rating 1717')
  await slider.press('End')
  await expect(slider).toHaveAttribute('aria-valuetext', 'Feb 29, 2024, rating 1745')
  await slider.hover({ position: { x: 0, y: 40 } })
  await expect(chart.locator('.rating-tip')).toContainText('Jan 31, 2024')
  await page.getByRole('button', { name: /Blitz/ }).click()
  await expect(chart).toContainText('-50')
  await expect(chart).toContainText('Peak 1600')
  await expect(chart).toContainText('2 rated days')
  expect(requests).toHaveLength(3)
})

test('an empty public history shows the real format counts for a different player', async ({ page }) => {
  await loadProfile(page, [])
  await expect(page.getByRole('heading', { name: 'Games by format' })).toBeVisible()
  await expect(page.locator('.game-counts')).toContainText('Rapid220')
  await expect(page.getByRole('slider')).toHaveCount(0)
  await expect(page.getByText(/Snapshot/)).toHaveCount(0)
})

test('the public example labels its saved history and fits narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await loadProfile(page, [], {
    ...player, id: 'drnykterstein', username: 'DrNykterstein',
    perfs: { ...player.perfs, rapid: { games: 0, rating: 1500 } },
  })
  await expect(page.getByText('Snapshot · Dec 16, 2026')).toBeVisible()
  await expect(page.getByRole('slider')).toHaveAttribute('aria-label', 'Blitz rating by rated day')
  await page.getByRole('button', { name: 'Use light theme' }).click()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
})
