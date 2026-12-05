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

async function freshFan(page: import('@playwright/test').Page) {
  await page.route('**/api/wrapped/fans', r => r.request().method() === 'GET' ? r.continue() : r.fulfill({ json: { ok: true, saved: true, deleted: true } }))
  await page.goto('/wrapped/fans')
  await page.evaluate(() => localStorage.removeItem('f1b-fan-wrapped-2026'))
  await page.reload()
  await page.getByRole('button', { name: 'Lights out' }).click()
}
async function skipToResults(page: import('@playwright/test').Page) {
  for (let i = 0; i < 20 && await page.getByRole('button', { name: 'Skip', exact: true }).isVisible(); i++) {
    await page.getByRole('button', { name: 'Skip', exact: true }).click()
  }
  await expect(page.getByRole('region', { name: 'Your Fan Wrapped' })).toBeVisible()
}

test('replacing P1 preserves P2 and P3, and swapping never duplicates a pick', async ({ page }) => {
  await freshFan(page)
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Skip', exact: true }).click()
  const options = page.getByRole('group', { name: /choose three, in order/ }).getByRole('button')
  for (let i = 0; i < 3; i++) await options.nth(i).click()
  await page.getByRole('button', { name: 'P1: Antonelli. Replace', exact: true }).click()
  await options.filter({ hasText: 'Hamilton' }).click()
  for (const name of ['P1: Hamilton. Replace', 'P2: Verstappen. Replace', 'P3: Russell. Replace']) await expect(page.getByRole('button', { name, exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'P1: Hamilton. Replace', exact: true }).click()
  await options.filter({ hasText: 'Verstappen' }).click()
  await expect(page.getByRole('button', { name: 'P1: Verstappen. Replace', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'P2: Hamilton. Replace', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'P3: Russell. Replace', exact: true })).toBeVisible()
})

test('skipping the whole quiz invents no viewing or relationship answers', async ({ page }) => {
  await freshFan(page)
  await skipToResults(page)
  const story = page.getByRole('region', { name: 'Your Fan Wrapped' })
  // Only the grid-wide luck chapter remains before the evidence-free fan type.
  await expect(story).not.toContainText(/hours, roughly|Your sleep|Your relationship status/)
  await page.getByRole('button', { name: 'Your fan type', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'The Mystery Fan', exact: true })).toBeVisible()
  const answers = await page.evaluate(() => JSON.parse(localStorage.getItem('f1b-fan-wrapped-2026')!).answers)
  for (const key of ['sessions', 'weekends', 'tz', 'live', 'relF1', 'relTeam']) expect(answers).not.toHaveProperty(key)
})

test('hours have a session breakdown and replay arrow keys stay on the race', async ({ page }) => {
  await freshFan(page)
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  // Skip the time zone and all questions until Race of the year.
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Skip', exact: true }).click()
  const options = page.getByRole('group', { name: /choose three, in order/ }).getByRole('button')
  for (let i = 0; i < 3; i++) await options.nth(i).click()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await skipToResults(page)
  await expect(page.getByRole('definition').first()).toBeVisible()
  await expect(page.getByRole('term').filter({ hasText: /Qualifying/ })).toBeVisible()
  await expect(page.getByRole('term').filter({ hasText: /^Grands Prix$/ })).toBeVisible()
  // Plain content no longer acts as an invisible Next button.
  await page.getByRole('heading', { name: /hours/i }).click()
  await expect(page.getByRole('term').filter({ hasText: /^Grands Prix$/ })).toBeVisible()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  const slider = page.getByRole('slider', { name: 'Replay lap' })
  await expect(slider).toBeVisible()
  await expect(slider).toHaveValue(await slider.getAttribute('max') ?? '')
  await slider.press('ArrowLeft')
  await expect(slider).toBeVisible()
  expect(Number(await slider.inputValue())).toBe(Number(await slider.getAttribute('max')) - 1)
  await slider.press('ArrowRight')
  await expect(slider).toBeVisible()
  await expect(slider).toHaveValue(await slider.getAttribute('max') ?? '')
})
