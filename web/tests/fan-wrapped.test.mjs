import test from 'node:test'
import assert from 'node:assert/strict'
import { load } from './load.mjs'
const w = load('../src/lib/wrapped.ts')
const f = load('../src/lib/fan-wrapped.ts', { './wrapped': w })

const calendar = [
  { round: 1, name: 'Australian Grand Prix', circuit: '', start: '2026-03-08T04:00:00Z', sprint: false, raced: true },
  { round: 2, name: 'Chinese Grand Prix', circuit: '', start: '2026-03-15T07:00:00Z', sprint: true, raced: true },
  { round: 3, name: 'Miami Grand Prix', circuit: '', start: '2026-05-03T20:00:00Z', sprint: true, raced: true },
]
const races = { 1: { minutes: 100, replay: [], lead_changes: [], safety_car_laps: [3, 4] }, 2: { minutes: 120, replay: [], lead_changes: [1, 2, 3, 4], safety_car_laps: [] } }
const standings = ['Mercedes', 'Ferrari', 'McLaren', 'Red Bull Racing', 'Williams'].map((team, i) => ({ team, points: 100 - i * 10, position: i + 1 }))
const fd = (code, team, position, extra = {}) => ({ code, slug: code.toLowerCase(), name: 'Ada ' + code, team, teams: [team], position, points: 0, hook: '', mate: null, lost_points: 0, shocks: [], ...extra })
const props = {
  calendar, raceNames: {}, teams: standings.map(s => s.team),
  season: { races, safety_car_gains: { AAA: 6, BBB: -2 }, team_standings: standings, pair_laps: { 'AAA|CCC': 40 }, moments: [{ id: 'comeback-2-AAA', kind: 'comeback', round: 2, drivers: ['AAA'], grid: 19, finish: 1 }] },
  drivers: [fd('AAA', 'Mercedes', 1), fd('BBB', 'Williams', 12, { lost_points: 30 }), fd('CCC', 'Ferrari', 4), fd('DDD', 'McLaren', 3)],
}

test('hours count the sessions each weekend really had, with untimed races at the typical length', () => {
  const race = f.hoursWatched({ race: true, qualifying: false, practice: false, sprint: false }, 3, calendar, races)
  assert.equal(race, Math.round((100 + 120 + 120) / 60)) // the untimed Miami race counts at the typical 120
  const all = f.hoursWatched({ race: true, qualifying: true, practice: true, sprint: true }, 3, calendar, races)
  // races 340; practice 3 h + 1 h + 1 h; qualifying 1 h each plus 45 min sprint qualifying twice; sprints 30 min twice
  assert.equal(all, Math.round((340 + 300 + 270 + 60) / 60))
  assert.equal(f.hoursWatched({ race: true }, 0, calendar, races), 0)
})

test('hour comparisons swap as the total grows', () => {
  assert.match(f.hoursComparison(2), /Easing in/)
  assert.match(f.hoursComparison(9), /^Long enough for 13,000 pit stops\. At 2\.5 seconds each\.$/)
  assert.match(f.hoursComparison(36), /1\.5 Le Mans 24 Hours/)
  assert.match(f.hoursComparison(36, 40), /Le Mans/)
  assert.match(f.hoursComparison(60, 40), /^More F1 than the drivers actually raced: .* is 40 hours\.$/)
  assert.doesNotMatch(f.hoursComparison(70), /London|Sydney|flight/)
  assert.deepEqual(f.hoursYardsticks(60, 40).map(y => y.value), ['86,400', '2.5×', '1.5×'])
  assert.equal(f.hoursYardsticks(60).length, 2)
  assert.equal(f.seasonRaceHours([{ round: 1 }, { round: 2 }, { round: 3 }], { 1: { minutes: 90 }, 2: { minutes: 30 }, 3: { minutes: null } }), 2)
})

test('night alarms use the fan’s own time zone', () => {
  assert.equal(f.alarms(calendar, 'Europe/London'), 1)      // Australia at 04:00
  assert.equal(f.alarms(calendar, 'Australia/Sydney'), 0)
  assert.equal(f.alarms(calendar, 'America/Los_Angeles'), 1) // China at 00:00; Australia is 21:00 the evening before
})

test('the Fans’ Championship scores podium votes 25, 18, 15', () => {
  assert.deepEqual(f.podiumTable([['A', 'B', 'C'], ['B', 'A']]), [{ id: 'A', points: 43 }, { id: 'B', points: 43 }, { id: 'C', points: 15 }])
  assert.equal(f.fanShare(9, 9), null)
  assert.equal(f.fanShare(1, 10), 10)
})

test('a bracket draws the top four and spreads the rest', () => {
  assert.deepEqual(f.bracketDraw([...'abcdefghijkl']), [...'abcd', 'e', 'g', 'i', 'k'])
  assert.deepEqual(f.bracketDraw([...'abc']), [...'abc'])
})

test('shocks only use fair forecasts and achieved outcomes', () => {
  const series = [
    { round: 1, finish: 1, status: 'Finished', win: 0.13, podium: 0.4, live: false, published: false, fair: true },
    { round: 2, finish: 1, status: 'Finished', win: 0.02, podium: 0.1, live: false, published: false, fair: false },
    { round: 3, finish: 3, status: 'Finished', win: 0.01, podium: 0.03, live: true, published: true, fair: true },
    { round: 4, finish: 9, status: 'Finished', win: 0, podium: 0.01, live: true, published: true, fair: true },
  ]
  const s = f.shocksFor({ code: 'AAA', model: { series } })
  assert.deepEqual(s.map(x => [x.round, x.outcome, x.voice]), [[1, 'win', 'replay'], [3, 'podium', 'published']])
  // Fans aren't asked to guess our model: they pick the shock, and the model's odds are the reveal.
  assert.equal(f.oddsVerdict(s[0]), 'A replay of our model gave it 13%. We thought it could happen. You didn’t.')
  assert.equal(f.oddsVerdict(s[1]), 'We gave it 3%. We didn’t see it coming either.')
  assert.deepEqual(f.cleanAnswers({ shock: { id: 'AAA-1' } }), { shock: { id: 'AAA-1' } })
})

test('luck is two facts: Safety Car places and points lost while in the points', () => {
  assert.equal(f.lostPoints([{ position_when_out: 2 }, { position_when_out: 14 }, { position_when_out: null }]), 18)
  const m = f.luckMarkers(props.drivers, props.season.safety_car_gains)
  assert.ok(m.AAA > 0)
  assert.equal(m.BBB, -1) // 2 places lost under Safety Cars and 30 points lost: the unluckiest here
  assert.equal(f.luckVerdict('lucky', m.AAA, 'Alpha'), 'The data agrees about Alpha.')
  assert.equal(f.luckVerdict('lucky', 0.05, 'Gamma'), 'The data says Gamma was neither, really.')
  assert.equal(f.luckVerdict('lucky', m.BBB, 'Beta'), 'The data had Beta down as unlucky. Hmm.')
})

test('grades: letters, the standings lean and the biggest disagreement', () => {
  assert.deepEqual([10, 7, 5, 4, 1].map(f.letter), ['A', 'B', 'C', 'D', 'F'])
  assert.equal(f.standingsGrade(1, 11), 10)
  assert.equal(f.standingsGrade(11, 11), 2)
  const grades = { Mercedes: 10, Ferrari: 4, McLaren: 8, 'Red Bull Racing': 7, Williams: 9 }
  // Ferrari (5th for you, 2nd for real) and Williams (2nd for you, 5th for real) tie; the higher-placed team is named.
  assert.deepEqual(f.biggestDisagreement(grades, standings), { team: 'Ferrari', line: 'You gave Ferrari a 4. They finished 2nd. Tough crowd.' })
  assert.equal(f.biggestDisagreement({ Mercedes: 9, Ferrari: 8 }, standings), null)
  assert.ok(f.gradeLean(grades, standings) > 0)
})

test('a duo gets their head-to-head as teammates, or their laps side by side', () => {
  const a = fd('AAA', 'Mercedes', 1, { mate: { code: 'EEE', quali: [11, 11], races: [13, 5] } })
  assert.match(f.duoFact(a, fd('EEE', 'Mercedes', 3), {}), /^Teammates: AAA out-qualified EEE 11–11/)
  assert.match(f.duoFact(a, fd('CCC', 'Ferrari', 4), props.season.pair_laps), /for 40 laps/)
})

test('fan types: every move counts, and the reasons say why', () => {
  const owl = f.fanTypes({ tz: 'America/Los_Angeles', live: true, weekends: 7 }, { ...props, calendar: [...calendar, ...calendar.map(c => ({ ...c, round: c.round + 3 })), { ...calendar[1], round: 9 }] })
  assert.equal(owl[0].key, 'owl')
  assert.match(owl[0].reasons[0], /races you watched started between 11 pm and 6 am/)
  const loyal = f.fanTypes({ driverPodium: ['AAA', 'DDD', 'CCC'], tip: { driver: 'AAA', guess: 4 }, teamPodium: ['Mercedes', 'Ferrari', 'McLaren'], relTeam: { team: 'Mercedes', status: 'In love' }, social: 'Mercedes' }, props)
  assert.equal(loyal[0].key, 'loyalist')
  const prophet = f.fanTypes({ tip: { driver: 'BBB', guess: 12 } }, props)
  assert.equal(prophet[0].key, 'prophet')
  const tough = f.fanTypes({ grades: { Mercedes: 3, Ferrari: 2, McLaren: 2, 'Red Bull Racing': 1, Williams: 1 } }, props)
  assert.equal(tough[0].key, 'tough')
  assert.equal(new Set(f.FAN_TYPES.map(t => t[0])).size, 11)
})

test('a fan type needs evidence: no owl without watching, no prophet for a wild guess, no type from nothing', () => {
  const night = { ...props, calendar: [...calendar, ...calendar.map(c => ({ ...c, round: c.round + 3 })), { ...calendar[1], round: 9 }] }
  assert.notEqual(f.fanTypes({ tz: 'America/Los_Angeles', live: true, weekends: 0 }, night)[0].key, 'owl')
  assert.notEqual(f.fanTypes({ tz: 'America/Los_Angeles', live: false, weekends: 7 }, night)[0].key, 'owl')
  // The champion (AAA) tipped to finish last is not a prophecy.
  const wild = f.fanTypes({ tip: { driver: 'AAA', guess: 20 } }, props)
  assert.ok(!wild.some(t => t.key === 'prophet'))
  const none = f.fanTypes({}, props)
  assert.deepEqual(none.map(t => t.key), ['mystery'])
  // Every type claimed comes with at least one reason from the answers.
  for (const t of f.fanTypes({ driverPodium: ['AAA', 'DDD', 'CCC'], weekends: 2 }, props)) assert.ok(t.reasons.length > 0, t.key)
})

test('equal grades are ties, so no disagreement is invented', () => {
  const all8 = Object.fromEntries(standings.map(s => [s.team, 8]))
  assert.equal(f.biggestDisagreement(all8, standings), null)
  // Two tied at the top, the rest in order: still no real disagreement.
  assert.equal(f.biggestDisagreement({ Mercedes: 9, Ferrari: 9, McLaren: 7, 'Red Bull Racing': 6, Williams: 5 }, standings), null)
})

test('ballots name each driver once, and only things that exist this season', () => {
  const known = { drivers: new Set(['ANT', 'VER', 'NOR']), teams: new Set(['Mercedes', 'Ferrari']), rounds: new Set([1, 2]), moments: new Set(['m01']), shocks: new Set(['ANT-1']), radio: new Set(['r1']), life: new Set(['l1']) }
  assert.equal(f.cleanAnswers({ driverPodium: ['ANT', 'ANT', 'ANT'] }).driverPodium, undefined)
  const c = f.cleanAnswers({ driverPodium: ['ANT', 'VER', 'XXX'], teamPodium: ['Mercedes', 'Mercedes'], racePodium: [1, 9], moment: 'm99', shock: { id: 'ANT-1' }, radio: 'r2', lifeKeep: ['l1'], grades: { Mercedes: 8, Narnia: 9 }, social: 'Ferrari' }, known)
  assert.deepEqual(c, { shock: { id: 'ANT-1' }, lifeKeep: ['l1'], grades: { Mercedes: 8 }, social: 'Ferrari' })
})

test('only the shapes the game makes are stored', () => {
  const clean = f.cleanAnswers({ driverPodium: ['ANT', 'VER', 'x'], tz: 'Europe/London', grades: { Ferrari: 8, Mercedes: 11 }, relF1: 'In love', email: 'a@b.c', weekends: 7, tip: { driver: 'ANT', guess: 2 } })
  assert.deepEqual(clean, { weekends: 7, tz: 'Europe/London', tip: { driver: 'ANT', guess: 2 }, grades: { Ferrari: 8 }, relF1: 'In love' })
  assert.equal(f.cleanAnswers(['nope']), null)
  assert.equal(f.cleanAnswers({ tz: 'x; DROP TABLE' }).tz, undefined)
})

test('fan results aggregate counts, podium tables and average grades', () => {
  const r = f.aggregate([{ driverPodium: ['ANT', 'VER', 'NOR'], grades: { Ferrari: 8 }, duo: ['VER', 'ANT'] }, { driverPodium: ['VER', 'ANT', 'NOR'], grades: { Ferrari: 5 } }])
  assert.equal(r.total, 2)
  assert.deepEqual(r.counts.driverP1, { ANT: 1, VER: 1 })
  assert.deepEqual(r.counts.duo, { 'ANT|VER': 1 })
  assert.equal(r.grades.Ferrari, 6.5)
  assert.deepEqual(r.tables.drivers[2], { id: 'NOR', points: 30 })
  assert.deepEqual(r.podiumCounts, { drivers: 2, teams: 0, races: 0 })
  assert.deepEqual(r.gradeCounts, { Ferrari: 2 })
})

test('ten submissions do not unlock a question or an under-sampled team grade', () => {
  const sets = Array.from({ length: 10 }, (_, i) => ({
    radio: 'radio-a',
    ...(i < 9 ? { moment: 'moment-a', grades: { Ferrari: 8, Williams: 7 } } : { grades: { Williams: 9 } }),
  }))
  const r = f.aggregate(sets)
  assert.equal(f.fanQuestionReady(r, 'radio'), true)
  assert.equal(f.fanQuestionReady(r, 'moment'), false)
  assert.equal(f.fanQuestionReady(r, 'duo'), false)
  assert.deepEqual(f.fanGradeAverages(r), { Williams: 7.2 })
  const tenth = f.aggregate([...sets, { moment: 'moment-b', grades: { Ferrari: 10 } }])
  assert.equal(f.fanQuestionReady(tenth, 'moment'), true)
  assert.equal(f.fanGradeAverages(tenth).Ferrari, 8.2)
})

test('each podium sample counts people, including partial votes, independently', () => {
  const r = f.aggregate([
    ...Array.from({ length: 10 }, () => ({ driverPodium: ['ANT'] })),
    ...Array.from({ length: 9 }, () => ({ teamPodium: ['Ferrari', 'Williams', 'Mercedes'] })),
    { racePodium: [] }, {},
  ])
  assert.deepEqual(r.podiumCounts, { drivers: 10, teams: 9, races: 0 })
  assert.equal(r.tables.drivers[0].points, 250)
})

test('chaos is relative: only the wildest third of races count', () => {
  const r = (sc, leads) => ({ minutes: 100, replay: [], lead_changes: Array(leads).fill(1), safety_car_laps: Array(sc).fill(1) })
  assert.deepEqual([...f.chaosRaces({ 1: r(2, 1), 2: r(9, 5), 3: r(4, 0), 4: r(0, 6), 5: r(3, 2), 6: r(1, 1) })].sort(), [2, 4])
})

test('shortlists: only approved items show, and radio quotes stay at 15 words or fewer', () => {
  const item = (id, approved, text = 'Short and sweet.') => ({ id, text, drivers: [], source: 'x', approved })
  const s = f.approvedOnly({ radio: [item('a', true), item('b', false), item('c', true, Array(16).fill('word').join(' '))], life: [item('d', true), item('e', 'yes')] })
  assert.deepEqual(s.radio.map(x => x.id), ['a'])
  assert.deepEqual(s.life.map(x => x.id), ['d'])
})

test('the shortlist file is well formed, and enough items are live with no starred-out swearing', async () => {
  const { readFile } = await import('node:fs/promises')
  const data = JSON.parse(await readFile(new URL('../src/data/wrapped/fan-shortlists-2026.json', import.meta.url), 'utf8'))
  for (const x of [...data.radio, ...data.life]) {
    assert.match(x.id, /^[a-z0-9-]{1,40}$/)
    assert.equal(typeof x.approved, 'boolean')
    assert.ok(x.source.startsWith('https://') || x.source.startsWith('headline:'), x.id)
  }
  for (const r of data.radio) assert.ok(r.text.split(/\s+/).length <= 15, r.id)
  const live = f.approvedOnly(data)
  assert.ok(live.radio.length >= 8 && live.life.length >= 8)
  assert.ok(live.radio.every(r => !r.text.includes('*')))
  assert.equal(new Set([...data.radio, ...data.life].map(x => x.id)).size, data.radio.length + data.life.length)
})

test('radio and real-life answers are stored as ids and counted per moment', () => {
  const clean = f.cleanAnswers({ radio: 'r02-bono-son', radioBracket: ['a', 'B!'], lifeKeep: ['l-a', 'l-b', 'l-a'], lifeSkip: ['l-b', 'l-c'] })
  assert.deepEqual(clean, { radio: 'r02-bono-son', lifeKeep: ['l-a', 'l-b'], lifeSkip: ['l-c'] })
  assert.equal(f.cleanAnswers({ radio: 'Free text here' }).radio, undefined)
  const r = f.aggregate([{ lifeKeep: ['l-a'], lifeSkip: ['l-b'], radio: 'x' }, { lifeKeep: ['l-a', 'l-b'] }])
  assert.deepEqual(r.counts.lifeKeep, { 'l-a': 2, 'l-b': 1 })
  assert.deepEqual(r.counts.lifeSeen, { 'l-a': 2, 'l-b': 2 })
  assert.deepEqual(r.counts.radio, { x: 1 })
})

test('seeing most off-track moments coming points to the Prophet; being surprised and in love, to the Big Heart', () => {
  const seer = f.fanTypes({ lifeKeep: ['a', 'b', 'c', 'd', 'e', 'f', 'g'], lifeSkip: ['h'] }, props)
  assert.equal(seer[0].key, 'prophet')
  assert.match(seer[0].reasons.join(' '), /saw 7 of 8 off-track moments coming/)
  const heart = f.fanTypes({ weekends: 3, live: true, lifeKeep: ['a'], lifeSkip: ['b', 'c', 'd', 'e', 'f'], driverPodium: ['BBB'], grades: { Williams: 9 } }, props)
  assert.equal(heart[0].key, 'heart')
})

test('relationship status is worked out from the answers, never picked', () => {
  const all = f.relationship({ weekends: 3, live: true }, props)
  assert.equal(all.f1, 'In love')
  assert.equal(f.relationship({ weekends: 1 }, props).f1, 'Just met')
  assert.equal(f.relationship({ weekends: 3, live: false }, props).f1, 'It’s complicated')
  const team = f.relationship({ driverPodium: ['BBB'], grades: { Williams: 9 } }, props)
  assert.deepEqual([team.team, team.status], ['Williams', 'In love'])
  assert.match(team.why, /finished 5th/)
  assert.equal(f.relationship({ driverPodium: ['AAA'], grades: { Mercedes: 5 } }, props).status, 'It’s complicated')
  assert.equal(f.relationship({ driverPodium: ['AAA'], grades: { Mercedes: 3 } }, props).status, 'Thinking of leaving')
})

test('the luck board ranks drivers by the data, no answers needed', () => {
  const r = f.luckRanking(props.drivers, props.season.safety_car_gains)
  assert.deepEqual(r.lucky.map(x => x[0]), ['AAA'])
  assert.deepEqual(r.unlucky.map(x => x[0]), ['BBB'])
})

test('every race has a moment, and they are not all about finishing positions', async () => {
  const { readFile } = await import('node:fs/promises')
  const data = JSON.parse(await readFile(new URL('../src/data/wrapped/fan-shortlists-2026.json', import.meta.url), 'utf8'))
  const live = f.approvedOnly(data).moments
  assert.equal(new Set(live.map(m => m.round)).size, live.length)
  assert.ok(live.length >= 22)
  assert.ok(new Set(live.map(m => m.kind)).size >= 4)
  assert.ok(live.every(m => /^[a-z0-9-]{1,40}$/.test(m.id) && m.text.length <= 110))
  assert.deepEqual(f.approvedOnly({ moments: [{ id: 'x', round: 1, kind: 'nope', stat: '', text: 'x', source: '', approved: true }] }).moments, [])
})

test('the radio bracket leads with widely covered quotes but keeps a few deeper cuts', () => {
  const q = (id, popular) => ({ id, popular })
  const items = [q('a', true), q('b'), q('c', true), q('d'), q('e', true), q('f', true), q('g'), q('h', true), q('i', true), q('j')]
  assert.deepEqual(f.radioDraw(items).map(x => x.id), ['a', 'c', 'e', 'f', 'h', 'b', 'd', 'g'])
  assert.deepEqual(f.radioDraw([q('a'), q('b', true)], 8).map(x => x.id), ['b', 'a'])
  assert.equal(f.radioDraw([...'abcdefgh'].map(id => q(id, true)).concat(q('z'))).filter(x => x.popular).length, 7)
})

test('session estimates explain partial viewing and use the same total as the hours headline', () => {
  const sessions = { practice: true, qualifying: true, sprint: true, race: true }
  const rounds = calendar.slice(0, 2)
  const rows = f.sessionBreakdown(sessions, 1, rounds, races)
  assert.equal(rows.find(r => r.key === 'practice').minutes, 120)
  assert.equal(rows.find(r => r.key === 'qualifying').minutes, 82.5)
  assert.equal(rows.find(r => r.key === 'sprint').minutes, 15)
  assert.equal(rows.find(r => r.key === 'race').minutes, 110)
  assert.equal(Math.round(rows.reduce((n, r) => n + r.minutes, 0) / 60), f.hoursWatched(sessions, 1, rounds, races))
  assert.deepEqual(f.sessionBreakdown(sessions, 0, rounds, races), [])
})
