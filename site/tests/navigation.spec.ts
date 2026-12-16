import { test, expect } from '@playwright/test'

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
