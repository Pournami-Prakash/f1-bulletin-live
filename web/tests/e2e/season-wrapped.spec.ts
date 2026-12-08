import { test, expect } from '@playwright/test'
import nextEnv from '@next/env'
nextEnv.loadEnvConfig(process.cwd())
test.skip(!Boolean(process.env.NEON_READ_DATABASE_URL || process.env.NEON_DATABASE_URL), 'Season Wrapped needs a read-only database connection')

test('the season story taps through every card to a 9:16 poster', async ({ page }) => {
  await page.goto('/wrapped/season')
  await expect(page.getByRole('heading', { name: /season/i }).first()).toBeVisible()
  const next = page.getByRole('button', { name: /^(Next|The poster)$/ })
  const chapter = page.locator('article')
  await expect(chapter).toHaveAttribute('data-chapter', 'open')
  const seen: string[] = []
  for (let i = 0; i < 30 && await chapter.count(); i++) {
    seen.push((await chapter.getAttribute('data-chapter'))!)
    await next.click()
  }
  for (const id of ['champion', 'title-race', 'teams', 'numbers', 'winners', 'records']) expect(seen).toContain(id)
  await expect(page.getByRole('img', { name: /F1 Wrapped 2026 poster/ })).toBeVisible()
  const size = await page.getByRole('img', { name: /F1 Wrapped 2026 poster/ }).evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])
  expect(size).toEqual([1080, 1920])
  await expect(page.getByRole('button', { name: 'Share image' })).toBeEnabled()
})

test('the winners card names a winner for every race', async ({ page }) => {
  await page.goto('/wrapped/season')
  const next = page.getByRole('button', { name: 'Next', exact: true })
  while (await page.locator('article').getAttribute('data-chapter') !== 'winners') await next.click()
  const cells = page.getByRole('list', { name: 'Race winners by round' }).getByRole('listitem')
  await expect(cells).toHaveCount(23)
  await expect(cells.filter({ hasText: '—' })).toHaveCount(0)
})
