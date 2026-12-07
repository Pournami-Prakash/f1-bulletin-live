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
  for (let i = 0; i < 20 && !(await page.locator('article[data-chapter=drivers]').isVisible()); i++) await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.locator('article[data-chapter=drivers]')).toBeVisible()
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
  await expect(page.getByText('Season points', { exact: true })).toBeVisible()
  await expect(page.getByText('2,500 vote pts', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Championship', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Fans’ vote', exact: true })).toBeVisible()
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
  await page.getByText('Tap to see it', { exact: false }).click()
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

test('full-season fans get a relationship from their picks, without a reasons panel', async ({ page }, testInfo) => {
  await page.route('**/api/wrapped/fans', r => r.fulfill({ json: { available: false } }))
  await page.addInitScript(() => localStorage.setItem('f1b-fan-wrapped-2026', JSON.stringify({
    id: crypto.randomUUID(), step: 999, card: 0, locked: [],
    answers: { weekends: 23, live: false, sessions: { race: true, qualifying: true, practice: false, sprint: false }, teamPodium: ['Mercedes', 'Ferrari', 'McLaren'], social: 'Williams', grades: { Mercedes: 9 } },
  })))
  await page.goto('/wrapped/fans')
  for (let i = 0; i < 5 && !(await page.getByRole('heading', { name: 'Free Agent' }).isVisible()); i++) {
    await page.getByRole('button', { name: 'Next', exact: true }).click()
  }
  await expect(page.getByRole('heading', { name: 'Free Agent' })).toBeVisible()
  await expect(page.getByText('Your picks cross garage lines. No exclusive deal.')).toBeVisible()
  await expect(page.getByText('YOUR SUNDAYS, ACCOUNTED FOR')).toHaveCount(0)
  const caption = page.getByText('Your picks cross garage lines. No exclusive deal.')
  const bounds = await caption.boundingBox()
  const cardBounds = await page.locator('article[data-chapter=status]').boundingBox()
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(cardBounds!.y + cardBounds!.height)
  const nav = await page.getByRole('button', { name: 'Previous', exact: true }).boundingBox()
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(nav!.y)

  await expect(page.getByText(/LIVE TRACE/)).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
  await page.screenshot({ path: testInfo.outputPath('relationship.png'), fullPage: true, animations: 'disabled' })
})

test('fan type reveals its object and secondary type without listing reasons', async ({ page }, testInfo) => {
  await page.route('**/api/wrapped/fans', r => r.fulfill({ json: { available: false } }))
  await page.addInitScript(() => localStorage.setItem('f1b-fan-wrapped-2026', JSON.stringify({
    id: crypto.randomUUID(), step: 999, card: 999, locked: [],
    answers: { weekends: 23, live: false, sessions: { race: true, qualifying: true, practice: true, sprint: true }, slots: { roadTrip: 'ANT', karaoke: 'VER', quiz: 'NOR' }, radio: 'example', relF1: 'Free Agent' },
  })))
  await page.addInitScript(() => {
    const words: string[] = []
    ;(window as typeof window & { posterWords: string[] }).posterWords = words
    const original = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y, maxWidth) {
      words.push(text)
      if (maxWidth === undefined) original.call(this, text, x, y)
      else original.call(this, text, x, y, maxWidth)
    }
  })
  await page.goto('/wrapped/fans')
  await expect(page.getByRole('heading', { name: 'The Analyst', exact: true })).toBeVisible()
  expect(await page.getByRole('heading', { name: 'The Analyst', exact: true }).evaluate(el => getComputedStyle(el).whiteSpace === 'nowrap' && el.scrollWidth <= el.clientWidth + 1)).toBe(true)
  const footer = await page.getByRole('button', { name: 'Delete my answers', exact: true }).boundingBox()
  expect(footer!.y + footer!.height).toBeLessThanOrEqual(page.viewportSize()!.height)
  await expect(page.getByText('Calculating your fan type…')).toHaveCount(0)
  await expect(page.getByText('You watch practice and qualifying.', { exact: true })).toHaveCount(0)
  await expect(page.getByText(/With a dash of/)).toBeVisible()
  await expect(page.getByText('You gave yourself away')).toHaveCount(0)
  const art = await page.request.get('/images/wrapped/fan-sculptures-v1.webp')
  expect(art.status()).toBe(200)
  expect(art.headers()['content-type']).toContain('image/webp')
  await expect(page.getByRole('button', { name: 'Save my poster' })).toBeEnabled()
  const posterWords = await page.evaluate(() => (window as typeof window & { posterWords: string[] }).posterWords)
  expect(posterWords).toContain('THE ANALYST')
  expect(posterWords.join(' ')).not.toMatch(/RELATIONSHIP|FREE AGENT|GRID STATUS/)
  expect(posterWords.join(' ')).toContain('ROAD TRIP WITH ANTONELLI? YES PLEASE.')
  expect(posterWords.join(' ')).not.toMatch(/Karaoke|Pub quiz|Not answered/i)
  await expect(page.getByText('Your full quiz receipt', { exact: true })).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
  await page.screenshot({ path: testInfo.outputPath('fan-type.png'), fullPage: true, animations: 'disabled' })
})

test('hours and driver results fit the viewport with metrics instead of oversized decoration', async ({ page }, testInfo) => {
  await page.route('**/api/wrapped/fans', r => r.fulfill({ json: { available: true, data: {
    total: 100, counts: { driverP1: { NOR: 30, ANT: 70 } }, grades: {}, gradeCounts: {},
    podiumCounts: { drivers: 100, teams: 0, races: 0 },
    tables: { drivers: [{ id: 'ANT', points: 723 }, { id: 'VER', points: 623 }, { id: 'RUS', points: 382 }], teams: [], races: [] },
  } } }))
  await page.addInitScript(() => localStorage.setItem('f1b-fan-wrapped-2026', JSON.stringify({
    id: crypto.randomUUID(), step: 999, card: 0, locked: [], answers: {
      weekends: 23, live: true, sessions: { practice: true, qualifying: true, sprint: true, race: true }, driverPodium: ['NOR', 'LEC', 'SAI'],
    },
  })))
  await page.goto('/wrapped/fans')
  await expect(page.getByRole('heading', { name: /hours of F1/ })).toBeVisible()
  await expect(page.getByText(/Estimated from|Session totals are rounded/)).toHaveCount(0)
  await expect(page.locator('article[data-chapter=hours] > svg')).toHaveCount(0)
  const viewport = page.viewportSize()!
  const bottom = async () => { const box = await page.getByRole('button', { name: 'Next', exact: true }).boundingBox(); return box!.y + box!.height }
  expect(await bottom()).toBeLessThanOrEqual(viewport.height)
  await page.screenshot({ path: testInfo.outputPath('hours.png'), fullPage: true, animations: 'disabled' })
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Norris', exact: true })).toBeVisible()
  await expect(page.getByText('Season points', { exact: true })).toBeVisible()
  await expect(page.locator('article[data-chapter=drivers] > svg')).toHaveCount(0)
  expect(await bottom()).toBeLessThanOrEqual(viewport.height)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
  await page.screenshot({ path: testInfo.outputPath('driver.png'), fullPage: true, animations: 'disabled' })
})

test('the poster is a 9:16 card with three short lines, not every answer, and keeps its text inside the canvas', async ({ page }, testInfo) => {
  const { readFileSync } = await import('node:fs')
  const lists = JSON.parse(readFileSync(new URL('../../src/data/wrapped/fan-shortlists-2026.json', import.meta.url), 'utf8'))
  const life = lists.life.filter((item: { approved: boolean }) => item.approved).slice(0, 10)
  const radio = lists.radio.find((item: { approved: boolean }) => item.approved)
  const moment = lists.moments.find((item: { approved: boolean }) => item.approved)
  await page.route('**/api/wrapped/fans', r => r.fulfill({ json: { available: false } }))
  await page.addInitScript(answers => {
    localStorage.setItem('f1b-fan-wrapped-2026', JSON.stringify({ id: crypto.randomUUID(), step: 999, card: 999, locked: [], answers }))
    type Mark = { text: string; x: number; y: number; width: number; canvasWidth: number; canvasHeight: number }
    const marks: Mark[] = []
    ;(window as typeof window & { posterMarks: Mark[] }).posterMarks = marks
    const original = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y) {
      marks.push({ text, x, y, width: this.measureText(text).width, canvasWidth: this.canvas.width, canvasHeight: this.canvas.height })
      original.call(this, text, x, y)
    }
  }, {
    weekends: 23, live: true, tz: 'Europe/London', sessions: { practice: true, qualifying: true, sprint: true, race: true },
    driverPodium: ['NOR', 'LEC', 'SAI'], teamPodium: ['McLaren', 'Ferrari', 'Williams'], racePodium: [1, 2, 3],
    tip: { driver: 'ANT', guess: 1 }, radio: radio.id, moment: moment.id, social: 'Williams',
    grades: { McLaren: 10, Ferrari: 9, Williams: 8, Mercedes: 7, 'Red Bull Racing': 6, Haas: 5 },
    lifeKeep: life.slice(0, 5).map((item: { id: string }) => item.id), lifeSkip: life.slice(5).map((item: { id: string }) => item.id),
    slots: { roadTrip: 'ANT', karaoke: 'VER', quiz: 'NOR' },
  })
  await page.goto('/wrapped/fans')
  await expect(page.getByRole('button', { name: 'Save my poster' })).toBeEnabled()
  const finale = page.locator('section[aria-labelledby=fan-type]')
  await expect(finale.locator('dl')).toContainText('Your driver of the yearNorris')
  await expect(finale.locator('dl')).toContainText('Your team of the yearMcLaren')
  await expect(finale.locator('dl')).not.toContainText('teams graded')
  const marks = await page.evaluate(() => (window as typeof window & { posterMarks: { text: string; x: number; y: number; width: number; canvasWidth: number; canvasHeight: number }[] }).posterMarks)
  const text = marks.map(mark => mark.text).join(' ')
  for (const value of ['RIDING WITH NORRIS ALL YEAR.', 'MCLAREN, ALWAYS.']) expect(text).toContain(value)
  expect(text).toMatch(/STILL NOT OVER THE .+ GP\./)
  expect(text).not.toMatch(/GRID STATUS|RELATIONSHIP WITH F1|P3:|10\/10|Karaoke|Saw it coming/)
  expect(text).not.toContain(radio.text)
  for (const mark of marks) {
    expect(mark.x).toBeGreaterThanOrEqual(0)
    expect(mark.x + mark.width).toBeLessThanOrEqual(mark.canvasWidth)
    expect(mark.y).toBeLessThan(mark.canvasHeight)
  }
  await page.getByText('Tap to see it', { exact: false }).click()
  const poster = page.getByRole('img', { name: /Your Fan Wrapped poster/ })
  await expect(poster).toBeVisible()
  await page.getByRole('button', { name: 'Close poster ×', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save my poster' }).click()
  const download = await downloadPromise
  const file = testInfo.outputPath('poster.png')
  await download.saveAs(file)
  expect(pngSize(readFileSync(file))).toEqual({ width: 1080, height: 1920 })
})

const pngSize = (bytes: Buffer) => ({ width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) })
const finished = (answers: object, card = 0) => JSON.stringify({ id: crypto.randomUUID(), step: 999, card, locked: [], answers })

test('fans see where they sit among other fans, and how common their type is', async ({ page }) => {
  const counts = { weekends: { 23: 2, 10: 18 }, raceP1: { 1: 1, 2: 19 }, teamP1: { McLaren: 12, Ferrari: 8 }, type: { analyst: 3, owl: 17 } }
  await page.route('**/api/wrapped/fans', r => r.request().method() === 'GET'
    ? r.fulfill({ json: { available: true, data: { total: 20, counts, grades: {}, gradeCounts: {}, podiumCounts: { drivers: 0, teams: 20, races: 20 }, tables: { drivers: [], teams: [], races: [] } } } })
    : r.abort())
  await page.addInitScript(s => localStorage.setItem('f1b-fan-wrapped-2026', s), finished({ weekends: 23, live: true, sessions: { practice: true, qualifying: true, sprint: true, race: true }, racePodium: [1, 2, 3], teamPodium: ['McLaren', 'Ferrari', 'Williams'], grades: { McLaren: 9, Ferrari: 8, Williams: 7 } }))
  await page.goto('/wrapped/fans')
  for (let i = 0; i < 12 && !(await page.locator('article[data-chapter=crowd]').isVisible()); i++) await page.getByRole('button', { name: 'Next', exact: true }).click()
  const crowd = page.locator('article[data-chapter=crowd]')
  await expect(crowd.getByRole('heading')).toHaveText('Only 5%')
  await expect(crowd).toContainText('Top 10%')
  await expect(crowd).toContainText('60%')
  for (let i = 0; i < 12 && !(await page.getByRole('button', { name: 'Your fan type', exact: true }).isVisible()); i++) await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByRole('button', { name: 'Your fan type', exact: true }).click()
  await expect(page.getByText(/% of fans got this type\./)).toBeVisible()
})

test('a challenge link opens on the comparison, carries no id, and leaves the address clean', async ({ page }) => {
  await page.route('**/api/wrapped/fans', r => r.request().method() === 'GET' ? r.fulfill({ json: { available: false } }) : r.abort())
  const mine = { weekends: 23, live: true, sessions: { practice: false, qualifying: true, sprint: false, race: true }, driverPodium: ['NOR', 'LEC', 'SAI'], racePodium: [1, 2, 3] }
  await page.addInitScript(s => { if (!localStorage.getItem('f1b-fan-wrapped-2026')) localStorage.setItem('f1b-fan-wrapped-2026', s) }, finished(mine, 999))
  const code = Buffer.from(JSON.stringify({ k: 'prophet', d: 'NOR', r: 2, w: 12 })).toString('base64url')
  await page.goto('/wrapped/fans?vs=' + code)
  const card = page.locator('article[data-chapter=friend]')
  await expect(card).toBeVisible()
  await expect(card).toContainText('You both picked Norris. You disagree on the race.')
  await expect(card.getByRole('table')).toContainText('Weekends watched')
  expect(page.url()).not.toContain('vs=')
  for (let i = 0; i < 3 && !(await page.getByRole('button', { name: 'Your fan type', exact: true }).isVisible()); i++) await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByRole('button', { name: 'Your fan type', exact: true }).click()
  await expect(page.getByText('Your friend is The Prophet.')).toBeVisible()
  await expect(page.getByText('See you on the grid.')).toBeVisible()
  await expect(page.getByText(/2027 starts in Bahrain on 14 March\./)).toBeVisible()
  // The challenge link this fan sends carries their picks, never the id that can delete their answers.
  await page.evaluate(() => { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); (window as typeof window & { copied?: string }).copied = ''; navigator.clipboard.writeText = async (t: string) => { (window as typeof window & { copied?: string }).copied = t } })
  await page.getByRole('button', { name: 'Challenge a friend' }).click()
  const copied = await page.evaluate(() => (window as typeof window & { copied?: string }).copied ?? '')
  const id = await page.evaluate(() => JSON.parse(localStorage.getItem('f1b-fan-wrapped-2026')!).id)
  expect(copied).toMatch(/\/wrapped\/fans\?vs=[A-Za-z0-9_-]+$/)
  const sent = JSON.parse(Buffer.from(copied.split('vs=')[1], 'base64url').toString())
  expect(sent).toMatchObject({ d: 'NOR', r: 1, w: 23 })
  expect(copied).not.toContain(id)
})

test('any story card saves as a 9:16 image, and the fan type as a story and a post', async ({ page }) => {
  await page.route('**/api/wrapped/fans', r => r.request().method() === 'GET' ? r.fulfill({ json: { available: false } }) : r.abort())
  await page.addInitScript(s => localStorage.setItem('f1b-fan-wrapped-2026', s), finished({ weekends: 23, live: true, sessions: { practice: true, qualifying: true, sprint: true, race: true }, driverPodium: ['NOR', 'LEC', 'SAI'] }))
  await page.goto('/wrapped/fans')
  await expect(page.locator('article[data-chapter=hours]')).toBeVisible()
  let download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Share this card' }).click()
  let file = await download
  expect(file.suggestedFilename()).toBe('fan-wrapped-2026-hours.png')
  const { readFileSync } = await import('node:fs')
  expect(pngSize(readFileSync((await file.path())!))).toEqual({ width: 1080, height: 1920 })
  for (let i = 0; i < 12 && !(await page.getByRole('button', { name: 'Your fan type', exact: true }).isVisible()); i++) await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByRole('button', { name: 'Your fan type', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Story' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Share image' }).click()
  for (const [name, size] of [['Story 9:16', { width: 1080, height: 1920 }], ['Post 4:5', { width: 1080, height: 1350 }]] as const) {
    await expect(page.getByRole('button', { name, exact: true })).toBeEnabled()
    download = page.waitForEvent('download')
    await page.getByRole('button', { name, exact: true }).click()
    file = await download
    expect(pngSize(readFileSync((await file.path())!))).toEqual(size)
  }
})
