import test from 'node:test'
import assert from 'node:assert/strict'
import { load } from './load.mjs'

const { isRaceOver, publishedSeason } = await load('../src/lib/race-calendar.ts')

test('2027 opens in Bahrain and has 24 ordered rounds with 10 sprints', () => {
  const races = publishedSeason(2027, Date.parse('2026-12-31T00:00:00Z'))
  assert.equal(races.length, 24)
  assert.equal(races.filter(r => r.is_sprint_weekend).length, 10)
  assert.equal(races[0].race_name, 'Bahrain Grand Prix')
  assert.equal(races[0].race_start_utc, '2027-03-14T15:00:00Z')
  assert.equal(races[0].flag_emoji, '🇧🇭')
  races.forEach((r, i) => {
    assert.equal(r.round, i + 1)
    assert.equal(r.is_completed, false)
    if (i) assert.ok(r.race_start_utc > races[i - 1].race_start_utc)
    const day = new Date(r.race_date).getUTCDay()
    assert.equal(day, r.race_name === 'Las Vegas Grand Prix' ? 6 : 0, r.race_name)
  })
})

test('a race is over three hours after it starts', () => {
  const race = { race_start_utc: '2026-12-06T13:00:00Z' }
  assert.equal(isRaceOver(race, Date.parse('2026-12-06T15:59:00Z')), false)
  assert.equal(isRaceOver(race, Date.parse('2026-12-06T16:00:00Z')), true)
})

test('seasons without a published schedule stay empty', () => {
  assert.deepEqual(publishedSeason(2028), [])
})
