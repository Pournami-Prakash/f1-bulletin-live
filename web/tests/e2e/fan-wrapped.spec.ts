import { test, expect } from '@playwright/test'
import nextEnv from '@next/env'
nextEnv.loadEnvConfig(process.cwd())
test.skip(!Boolean(process.env.NEON_READ_DATABASE_URL || process.env.NEON_DATABASE_URL), 'Fan Wrapped needs a read-only database connection')

test('a fan answers the quiz first, then taps through their results story to the fan type', async ({ page }) => {
  // Never add test answers to the real fan results: saves and deletes are answered here.
  await page.route('**/api/wrapped/fans', r => r.request().method() === 'GET' ? r.continue() : r.fulfill({ json: { ok: true, saved: true, deleted: true } }))
  await page.goto('/wrapped/fans')
  await page.evaluate(() => localStorage.clear()); await page.reload()
  await page.getByRole('button', { name: 'Lights out' }).click()
  await expect(page.getByRole('heading', { name: /Build your race weekend/i })).toBeVisible()
  // No reveal between questions: Next goes straight to the next question.
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByRole('heading', { name: /Where do you watch from/i })).toBeVisible()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  // Driver of the year: three taps fill the podium, no dragging needed.
  const chips = page.getByRole('group', { name: /choose three, in order/ }).getByRole('button')
  await expect(page.getByText(/First tap is P1/)).toBeVisible()
  await page.getByRole('searchbox').fill('zzz')
  await expect(page.getByText(/No match for/)).toBeVisible()
  await page.getByRole('searchbox').fill('')
  for (let i = 0; i < 3; i++) await chips.nth(i).click()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByText(/season in one line/)).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
  for (let i = 0; i < 20 && !(await page.getByRole('region', { name: 'Your Fan Wrapped' }).isVisible()); i++) await page.getByRole('button', { name: 'Skip', exact: true }).click()
  // The story: hours first, the fan's driver pick, then on to the fan type.
  await expect(page.getByRole('heading', { name: /hours/i })).toBeVisible()
  await page.keyboard.press('ArrowRight')
  for (let i = 0; i < 20 && !(await page.getByText(/season in one line/).isVisible()); i++) await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByText(/season in one line/)).toBeVisible()
  for (let i = 0; i < 20 && !(await page.getByRole('button', { name: /Your fan type/ }).isVisible()); i++) await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByRole('button', { name: /Your fan type/ }).click()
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
