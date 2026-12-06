import { test, expect } from '@playwright/test'
import nextEnv from '@next/env'
nextEnv.loadEnvConfig(process.cwd())
test.skip(!Boolean(process.env.NEON_READ_DATABASE_URL || process.env.NEON_DATABASE_URL), 'Fan Wrapped needs a read-only database connection')

test('fan grades require ten answers for each team and never invent missing grades', async ({ page }) => {
  await page.route('**/api/wrapped/fans', r => r.fulfill({ json: { ok: true, available: true, data: {
    total: 100, counts: {}, tables: { drivers: [], teams: [], races: [] },
    podiumCounts: { drivers: 0, teams: 0, races: 0 },
    grades: { Ferrari: 8, Williams: 7, Mercedes: 6 }, gradeCounts: { Ferrari: 9, Williams: 10, Mercedes: 1 },
  } } }))
  await page.addInitScript(() => localStorage.setItem('f1b-fan-wrapped-2026', JSON.stringify({
    id: crypto.randomUUID(), step: 999, card: 0, locked: [], answers: { grades: { Ferrari: 9, Williams: 8, Mercedes: 7 } },
  })))
  await page.goto('/wrapped/fans')
  await page.getByRole('radio', { name: 'Fans’ average', exact: true }).click()
  const chart = page.getByRole('img', { name: 'Fans’ team ranking by grade beside the real constructors’ standings' })
  await expect(chart).toContainText('Williams')
  await expect(chart).not.toContainText('Ferrari')
  await expect(chart).not.toContainText('Mercedes')
  await expect(page.getByText('Only teams graded by at least 10 fans appear.')).toBeVisible()
})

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
  await expect(page.getByRole('button', { name: 'Skip', exact: true })).toHaveCount(0)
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
  // With nothing answered there is no story to tell: straight to the evidence-free fan type.
  await expect(page.getByText(/hours, roughly|Your sleep|Your relationship status|Your F1 status/)).toHaveCount(0)
  if (await page.getByRole('button', { name: 'Your fan type', exact: true }).isVisible()) await page.getByRole('button', { name: 'Your fan type', exact: true }).click()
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

test('podium comparisons distinguish fan votes, season evidence includes missing data, and the poster expands', async ({ page }) => {
  // Isolated answers and fan totals: this exercise never writes real votes.
  await page.route('**/api/wrapped/fans', r => r.fulfill({ json: { ok: true, available: true, data: {
    total: 100, counts: { driverP1: { ANT: 60, VER: 40 } }, grades: {}, gradeCounts: {}, podiumCounts: { drivers: 100, teams: 100, races: 0 },
    tables: { drivers: [{ id: 'ANT', points: 2500 }, { id: 'VER', points: 1800 }, { id: 'RUS', points: 1500 }], teams: [{ id: 'Mercedes', points: 2500 }, { id: 'McLaren', points: 1800 }, { id: 'Ferrari', points: 1500 }], races: [] },
  } } }))
  await page.addInitScript(() => localStorage.setItem('f1b-fan-wrapped-2026', JSON.stringify({ id: crypto.randomUUID(), step: 999, card: 0, locked: [], answers: {
    driverPodium: ['VER', 'ANT', 'RUS'], teamPodium: ['Mercedes', 'Ferrari', 'McLaren'],
    weekends: 22, sessions: { practice: true, qualifying: true, race: true, sprint: false }, live: true,
  } })))
  await page.goto('/wrapped/fans')
  for (let i = 0; i < 15 && !(await page.locator('article[data-chapter=drivers]').isVisible()); i++) await page.getByRole('button', { name: 'Next', exact: true }).click()
  // The headline is the finding: the championship first, the fans only once there are enough ballots.
  await expect(page.getByText(/^The championship had Antonelli on top\. The fans put Antonelli first\.$/)).toBeVisible()
  await expect(page.getByText('2,500 vote pts', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Championship', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByText(/And the fans agree with you\./)).toBeVisible()
  // The setbacks card is one fact about the fan's P1, with a link to the full record in that driver's Wrapped.
  for (let i = 0; i < 15 && !(await page.locator('article[data-chapter=circumstances]').isVisible()); i++) await page.getByRole('button', { name: 'Next', exact: true }).click()
  const card = page.locator('article[data-chapter=circumstances]')
  await expect(card).toContainText(/Verstappen’s (hardest Sunday|reliability)/)
  await expect(card.getByRole('link', { name: /Verstappen’s Wrapped/ })).toHaveAttribute('href', /^\/wrapped\/[a-z_-]+#setbacks$/)
  await expect(page.getByLabel('Explore a driver')).toHaveCount(0)
  for (let i = 0; i < 15 && !(await page.getByRole('button', { name: 'Your fan type', exact: true }).isVisible()); i++) await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByRole('button', { name: 'Your fan type', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'The answers behind your type' })).toHaveCount(0)
  const poster = page.getByRole('img', { name: /Your Fan Wrapped poster/ })
  await expect(page.getByRole('button', { name: 'Save my poster' })).toBeEnabled()
  await expect(poster).not.toBeVisible()
  await page.locator('summary').filter({ hasText: 'Expand your poster' }).click()
  await expect(poster).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
})

test('the setbacks record lives in Driver Wrapped and opens from a #setbacks link', async ({ page }) => {
  await page.goto('/wrapped/russell#setbacks')
  const evidence = page.getByRole('region', { name: 'Season setbacks and circumstances' })
  await expect(page.getByRole('heading', { name: 'Setbacks and context, race by race' })).toBeVisible()
  await expect(evidence.getByRole('definition').first()).toHaveText('3')
  await expect(evidence.getByText('Position at retirement unavailable. No points estimate.', { exact: false })).toHaveCount(2)
  await expect(evidence).not.toContainText(/luck score|unluckiest|luckiest/)
  await expect(page.getByLabel('Explore a driver')).toHaveCount(0)
  await page.getByRole('button', { name: 'Incidents & penalties', exact: true }).click()
  await evidence.locator('summary').first().click()
  await expect(evidence).toContainText('these are not counts of separate incidents')
  await page.getByRole('button', { name: 'Race circumstances', exact: true }).click()
  await expect(evidence).toContainText('not a measure of benefit or harm')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
})
