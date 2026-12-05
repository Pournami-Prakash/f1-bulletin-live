import test from 'node:test'
import assert from 'node:assert/strict'
import { load } from './load.mjs'
const w = load('../src/lib/wrapped.ts')

const season = {
  season: 2026,
  rounds: [1, 2, 3].map(round => ({ round, name: ['Australian', 'Italian', 'Qatar'][round - 1] + ' Grand Prix', circuit: ['Albert Park Circuit', 'Autodromo Nazionale Monza', 'Sepang International Circuit'][round - 1], laps: 57, laps_raced: 57 })),
  standings: [], championships: {}, grid_facts: [], checks: { computed_at: '2026-12-05T00:00:00Z', jolpica: 'ok', jolpica_pending_rounds: [] },
}
const driver = (over = {}) => ({
  code: 'AAA', slug: 'aaa', name: 'Ada Alpha', number: '1', nationality: null, team: 'Mercedes', teams: ['Mercedes'], story: 'full',
  summary: { position: 1, points: 100, gp_points: 90, sprint_points: 10, starts: 3, entries: 3, wins: 1, podiums: 2, poles: 1, sprint_wins: 0, classified: 2, retired: 1, dns: 0, dsq: 0, fastest_laps: 0, avg_quali: 2, avg_finish_classified: 2 },
  counters: { laps: 150, km: 800.5, laps_led: 40, time_in_p1_min: 60.2, laps_in_top3: 100, sc_laps: 5, sc_min: 9.4, on_repeat: null },
  genre: [{ key: 'front_runner', label: 'Front-Runner', description: 'x', value: 0.7, percentile: 1 }],
  weekends: { high: { round: 2, grid: 19, finish: 1, status: 'Finished', expected: 7, expected_source: 'model', delta: 6 }, low: null },
  garage: [{ teammate: 'BBB', team: 'Mercedes', shared: 3, quali: [2, 1], race_both_classified: [1, 1], finished_ahead: [2, 1], median_quali_gap_ms: -50, points: [100, 40] }],
  rival: { driver: 'CCC', adjacent_laps: 40, shared: 3, quali: [2, 1], race_both_classified: [1, 0], finished_ahead: [2, 1], median_quali_gap_ms: null, laps_ahead: [30, 10], points: [100, 50], championship: [1, 3] },
  model: { series: [{ round: 2, predicted: 7, expected_points: 6, win: 0.004, podium: 0.1, live: false, published: false, finish: 1, status: 'Finished', points: 25 }], biggest_beat: { round: 2, outcome: 'win', probability: 0.004 }, points_vs_expected: 19, live_rounds: [] },
  what_if: [{ round: 3, laps_completed: 48, race_laps: 57, position_when_out: 2, best_position_held: 1, cause_confirmed: null }],
  number_one: [{ metric: 'wins', label: 'wins', unit: 'wins', rank: 1, of: 20, value: 1, sample: 3, tied: true }, { metric: 'km', label: 'kilometres raced', unit: 'km', rank: 1, of: 20, value: 800.5, sample: 3, tied: false }],
  oddities: [{ text: 'Odd but true.', kind: 'repeat', shared_by: 1, rarity: 1 }],
  shape: [{ round: 1, grid: 1, finish: 2, status: 'Finished', points: 18 }, { round: 2, grid: 19, finish: 1, status: 'Finished', points: 25 }, { round: 3, grid: 2, finish: 18, status: 'Retired', points: 0 }],
  ...over,
})
const names = { AAA: 'Ada Alpha', BBB: 'Bo Beta', CCC: 'Cy Gamma' }
const ids = cards => cards.map(c => c.id)

test('a probability for something that happened is never shown as 0%', () => {
  assert.equal(w.percent(0), 'under 1%')
  assert.equal(w.percent(0.0249), '2%')
  assert.equal(w.percent(0.999), 'over 99%')
})

test('forecast copy only says "We gave you" when the site showed that forecast before the race', () => {
  assert.equal(w.forecastVoice({ live: true, published: true }), 'We gave you')
  assert.equal(w.forecastVoice({ live: true, published: false }), 'Before lights out, our model gave you')
  assert.equal(w.forecastVoice({ live: false, published: false }), 'Our model, using only pre-race data, gave you')
})

test('full story: three acts in order, editorial cards hidden without approved editorial', () => {
  const cards = w.buildCards(driver(), season, names)
  assert.deepEqual(ids(cards), ['title', 'number-one', 'oddity', 'numbers', 'genre', 'high', 'garage', 'rival', 'model', 'what-if', 'poster'])
  assert.equal(cards[0].claim, 'DATA')
  assert.ok(cards.every((c, i) => i === 0 || c.act >= cards[i - 1].act))
  const model = cards.find(c => c.id === 'model')
  assert.match(model.line, /^Our model, using only pre-race data, gave you a win chance of under 1% in the Italian Grand Prix\. You won\.$/)
})

test('#1 at prefers an untied stat unless the editor picked one', () => {
  assert.equal(w.pickNumberOne(driver()).metric, 'km')
  assert.equal(w.pickNumberOne(driver(), { number_one: 'wins' }).metric, 'wins')
})

test('editorial replaces the cover and the award, and a confirmed cause is named', () => {
  const cards = w.buildCards(driver(), season, names, { title: 'Never count her out', award: 'Model menace', causes: { 3: 'a gearbox failure' } })
  assert.equal(cards[0].big, 'Never count her out')
  assert.equal(cards.at(-1).big, 'Model menace')
  assert.match(cards.find(c => c.id === 'what-if').line, /Then a gearbox failure\./)
})

test('an unconfirmed retirement cause is never guessed', () => {
  const card = w.buildCards(driver(), season, names).find(c => c.id === 'what-if')
  assert.match(card.line, /Then out of the race\./)
})

test('super-subs get a short story without rival, genre or #1-at', () => {
  const cards = w.buildCards(driver({ story: 'super_sub' }), season, names)
  for (const id of ['number-one', 'oddity', 'genre', 'rival', 'what-if']) assert.ok(!ids(cards).includes(id), id)
})

test('a what-if needs a top-10 position when the race ended', () => {
  const cards = w.buildCards(driver({ what_if: [{ round: 3, laps_completed: 2, race_laps: 57, position_when_out: 14 }] }), season, names)
  assert.ok(!ids(cards).includes('what-if'))
})

test('season shape leaves gaps for races not finished', () => {
  assert.deepEqual(w.shapeLine(driver().shape).map(p => p.finish), [2, 1, null])
})

test('long durations read as hours', () => {
  assert.equal(w.duration(735.3), '12 h 15 min')
  assert.equal(w.duration(95.4), '95 minutes')
})

test('circuit outlines map by name and Sepang has none', () => {
  assert.equal(w.circuitOutlineName('Lusail International Circuit'), 'LOSAIL INTERNATIONAL')
  assert.equal(w.circuitOutlineName('Circuit de Spa-Francorchamps'), 'CIRCUIT DE SPA-FRANCORCHAMPS')
  assert.equal(w.circuitOutlineName('Sepang International Circuit'), null)
})
