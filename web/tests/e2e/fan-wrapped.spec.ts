import { test, expect } from '@playwright/test'
import nextEnv from '@next/env'
nextEnv.loadEnvConfig(process.cwd())
test.skip(!Boolean(process.env.NEON_READ_DATABASE_URL || process.env.NEON_DATABASE_URL), 'Fan Wrapped needs a read-only database connection')

test('a fan can play a lap, get an instant reveal and reach their fan type', async ({ page }) => {
  await page.goto('/wrapped/fans')
  await page.evaluate(() => localStorage.clear()); await page.reload()
  await page.getByRole('button', { name: 'Lights out' }).click()
  await expect(page.getByRole('heading', { name: /Build your race weekend/i })).toBeVisible()
  await expect(page.getByText(/About \d+ hours/).first()).toBeVisible()
  await page.getByRole('button', { name: 'Lock it in', exact: true }).click()
  await expect(page.getByText(/of F1 this year/)).toBeVisible()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByRole('img', { name: /Race start times in/ })).toBeVisible()
  await page.getByRole('button', { name: 'Lock it in', exact: true }).click()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  // Driver of the year: three taps fill the podium, no dragging needed.
  const chips = page.getByRole('group', { name: /choose three, in order/ }).getByRole('button')
  for (let i = 0; i < 3; i++) await chips.nth(i).click()
  await page.getByRole('button', { name: 'Lock it in', exact: true }).click()
  await expect(page.getByText(/season in one line/)).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
  for (let i = 0; i < 20 && !(await page.getByText('YOUR FAN TYPE', { exact: false }).isVisible()); i++) {
    const skip = page.getByRole('button', { name: /^(Skip|Next)$/ }).last(); await skip.click()
  }
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(/^The /)
  await expect(page.getByRole('button', { name: /Save my poster/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Delete my answers/ })).toBeVisible()
})

test('fan results never expose raw answers and stay closed until the table exists', async ({ request }) => {
  const res = await request.get('/api/wrapped/fans')
  const body = await res.json()
  expect(body.ok).toBe(true)
  if (body.available) expect(body.data).not.toHaveProperty('rows')
  const bad = await request.post('/api/wrapped/fans', { data: { id: 'not-a-uuid', answers: {} } })
  expect(bad.status()).toBe(400)
})
