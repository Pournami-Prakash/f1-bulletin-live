import test from 'node:test'
import assert from 'node:assert/strict'
import { load } from './load.mjs'
const w = load('../src/lib/wrapped.ts')
const sw = load('../src/lib/season-wrapped.ts', { './wrapped': w })

const rounds = [1, 2, 3].map(round => ({ round, name: `Race ${round} Grand Prix`, circuit: 'Monza', city: '', country: '', date: '', laps: 50, laps_raced: 50, km_per_lap: 5, forecast: null }))
const shape = finishes => finishes.map((f, i) => ({ round: i + 1, grid: f.grid ?? f.finish, finish: f.finish, status: f.status ?? 'Finished', points: f.points ?? 0 }))
const driver = (code, team, position, summary, finishes, counters = {}) => ({
  code, slug: code.toLowerCase(), name: `Ada ${code}`, team, teams: [team], story: 'full',
  summary: { position, points: 0, wins: 0, podiums: 0, poles: 0, sprint_wins: 0, fastest_laps: 0, ...summary },
  counters: { laps_led: 0, ...counters }, garage: [], what_if: [], shape: shape(finishes),
})
const drivers = [
  driver('AAA', 'Mercedes', 1, { wins: 2, podiums: 3, poles: 2, fastest_laps: 1 }, [{ finish: 2, points: 18 }, { finish: 1, points: 25 }, { finish: 1, points: 25 }], { laps_led: 90 }),
  driver('BBB', 'Ferrari', 2, { wins: 1, podiums: 2, poles: 1, fastest_laps: 1 }, [{ finish: 1, points: 25 }, { finish: 2, points: 18 }, { finish: 5, status: 'Retired', grid: 2 }], { laps_led: 40 }),
  driver('CCC', 'Mercedes', 3, { podiums: 2 }, [{ finish: 3, points: 15 }, { finish: 3, points: 15 }, { finish: 2, points: 18 }]),
]
const season = {
  season: 2026, rounds,
  standings: [{ driver: 'AAA', points: 70, position: 1 }, { driver: 'BBB', points: 43, position: 2 }, { driver: 'CCC', points: 48, position: 3 }],
  championships: { sunday_merchant: { title: 'Sunday Merchant', table: [{ driver: 'CCC', value: 3, rank: 1 }] } },
  grid_facts: [], checks: {},
  fan: { races: { 1: { minutes: 90, replay: [], lead_changes: [3, 9], safety_car_laps: [4, 5, 6] }, 2: { minutes: 95, replay: [], lead_changes: [], safety_car_laps: [] } },
    team_standings: [{ team: 'Ferrari', points: 43, position: 2 }, { team: 'Mercedes', points: 118, position: 1 }], safety_car_gains: {}, pair_laps: {}, moments: [] },
}
const lists = {
  moments: [{ id: 'm13', round: 2, kind: 'comeback', stat: '19th → 1st', text: 'x', source: '', approved: true }, { id: 'm99', round: 1, kind: 'first', stat: '', text: '', source: '', approved: true }],
  shocks: [{ id: 's-pia-winless', label: 'No wins', sub: '', stat: '0 wins', line: '', source: '', approved: true }],
  letdowns: [{ id: 'l-cadillac', label: 'Zero', sub: '', stat: '0 points', line: '', source: '', approved: true }],
}

test('season story: champion, margin, podium and teams in order', () => {
  const s = sw.buildSeasonStory(season, drivers, lists)
  assert.equal(s.champion.code, 'AAA')
  assert.equal(s.champion.margin, 27)
  assert.equal(s.champion.runnerUp.code, 'BBB')
  assert.deepEqual(s.podium.map(d => d.code), ['AAA', 'BBB', 'CCC'])
  assert.deepEqual(s.teams.map(t => t.team), ['Mercedes', 'Ferrari'])
})

test('season story: winners count classified finishes only, and the numbers add up', () => {
  const s = sw.buildSeasonStory(season, drivers, lists)
  assert.deepEqual(s.races.map(r => r.winner?.code), ['BBB', 'AAA', 'AAA'])
  assert.deepEqual(s.races.map(r => r.pole?.code), ['BBB', 'AAA', 'AAA'])
  assert.deepEqual(s.numbers, { races: 3, laps: 150, km: 750, hours: 3, winners: 2, poleSitters: 2, safetyCarLaps: 3, leadChanges: 2 })
})

test('season story: records go to everyone tied, never to a zero', () => {
  const s = sw.buildSeasonStory(season, drivers, lists)
  const by = Object.fromEntries(s.leaders.map(l => [l.label, l]))
  assert.deepEqual(by['Most fastest laps'].drivers.map(d => d.code), ['AAA', 'BBB'])
  assert.equal(sw.holders(by['Most fastest laps'].drivers), 'AAA and BBB')
  assert.equal(by['Most sprint wins'], undefined)
  assert.deepEqual(sw.recordsSummary(s), { big: '4 of 5', small: 'records for AAA', line: 'Most fastest laps went to AAA and BBB (1).' })
})

test('season story: running points and who led each round', () => {
  const s = sw.buildSeasonStory(season, drivers, lists)
  assert.deepEqual(s.titleRace.totals.AAA, [18, 43, 68])
  assert.deepEqual(s.titleRace.leader, ['BBB', 'AAA', 'AAA'])
  assert.equal(sw.roundsLed(s), 2)
  assert.deepEqual(s.titleRace.drivers.map(d => d.code), ['AAA', 'BBB', 'CCC'])
})

test('season story: only hand-picked shortlist items, and the unofficial winners', () => {
  const s = sw.buildSeasonStory(season, drivers, lists)
  assert.deepEqual(s.moments.map(m => m.id), ['m13'])
  assert.equal(s.surprise.id, 's-pia-winless')
  assert.deepEqual(s.letdowns.map(l => l.id), ['l-cadillac'])
  assert.deepEqual(s.unofficial, [{ title: 'Sunday Merchant', driver: { code: 'CCC', slug: 'ccc', name: 'Ada CCC', team: 'Mercedes' } }])
  assert.equal(sw.buildSeasonStory(season, drivers).moments.length, 0)
})

test('season story: no story without a champion and a runner-up', () => {
  assert.equal(sw.buildSeasonStory({ ...season, standings: season.standings.slice(0, 1) }, drivers), null)
})
