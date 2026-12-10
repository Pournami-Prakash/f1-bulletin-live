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
  const owl = f.fanTypes({ tz: 'America/Los_Angeles', live: true, weekends: 7, sessions: { race: true } }, { ...props, calendar: [...calendar, ...calendar.map(c => ({ ...c, round: c.round + 3 })), { ...calendar[1], round: 9 }] })
  assert.equal(owl[0].key, 'owl')
  assert.match(owl[0].reasons[0], /races you watched started between 11 pm and 6 am/)
  const loyal = f.fanTypes({ driverPodium: ['AAA', 'DDD', 'CCC'], tip: { driver: 'AAA', guess: 4 }, teamPodium: ['Mercedes', 'Ferrari', 'McLaren'], relTeam: { team: 'Mercedes', status: 'Garage Exclusive' }, social: 'Mercedes' }, props)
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
  const clean = f.cleanAnswers({ driverPodium: ['ANT', 'VER', 'x'], tz: 'Europe/London', grades: { Ferrari: 8, Mercedes: 11 }, relF1: 'Garage Exclusive', email: 'a@b.c', weekends: 7, tip: { driver: 'ANT', guess: 2 } })
  assert.deepEqual(clean, { weekends: 7, tz: 'Europe/London', tip: { driver: 'ANT', guess: 2 }, grades: { Ferrari: 8 }, relF1: 'Garage Exclusive' })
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

test('self-reported calls point to Prophet; choosing paddock company points to Big Heart', () => {
  const seer = f.fanTypes({ lifeKeep: ['a', 'b', 'c', 'd', 'e', 'f', 'g'], lifeSkip: ['h'] }, props)
  assert.equal(seer[0].key, 'prophet')
  assert.match(seer[0].reasons.join(' '), /saw 7 of 8 off-track moments coming/)
  const heart = f.fanTypes({ weekends: 3, live: true, lifeKeep: ['a'], lifeSkip: ['b', 'c', 'd', 'e', 'f'], driverPodium: ['BBB'], grades: { Williams: 9 }, slots: { roadTrip: 'AAA', karaoke: 'BBB', quiz: 'CCC' } }, props)
  assert.equal(heart[0].key, 'heart')
})

test('relationship status is worked out from the answers, never picked', () => {
  const all = f.relationship({ weekends: 3, live: true }, props)
  assert.equal(all.f1, 'Flexible Contract')
  assert.equal(f.relationship({ weekends: 1 }, props).f1, 'Flexible Contract')
  assert.equal(f.relationship({ weekends: 3, live: false }, props).f1, 'Flexible Contract')
  const team = f.relationship({ driverPodium: ['BBB'], grades: { Williams: 9 } }, props)
  assert.deepEqual([team.team, team.status], ['Williams', 'Garage Exclusive'])
  assert.match(team.why, /9\/10/)
  assert.equal(f.relationship({ driverPodium: ['AAA'], grades: { Mercedes: 5 } }, props).status, 'Flexible Contract')
  assert.equal(f.relationship({ driverPodium: ['AAA'], grades: { Mercedes: 3 } }, props).status, 'Under Investigation')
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

test('pictures: a photo’s own image first, then its article’s preview, and only over https', () => {
  const previews = { 'https://f1.example/a': { site: 'F1', title: 'A', image: 'https://img.example/a.webp' } }
  const s = f.approvedOnly({ previews, shocks: [
    { id: 's1', label: 'One', sub: '', stat: '', line: '', source: '', approved: true, link: 'https://f1.example/a' },
    { id: 's2', label: 'Two', sub: '', stat: '', line: '', source: '', approved: true, link: 'javascript:alert(1)', image: 'http://img.example/x.jpg' },
  ], photos: [{ id: 'p1', label: 'Pic', sub: '', stat: '', line: '', source: 'https://f1.example/a', approved: true, image: 'https://img.example/p.webp' }] })
  assert.equal(f.pictureOf(s.shocks[0], s.previews), 'https://img.example/a.webp')
  assert.equal(s.shocks[1].link, undefined)
  assert.equal(s.shocks[1].image, undefined)
  assert.equal(f.pictureOf(s.shocks[1], s.previews), undefined)
  assert.equal(f.pictureOf(s.photos[0], s.previews), 'https://img.example/p.webp')
})

test('the radio bracket leads with widely covered quotes but keeps a few deeper cuts', () => {
  const q = (id, popular) => ({ id, popular })
  const items = [q('a', true), q('b'), q('c', true), q('d'), q('e', true), q('f', true), q('g'), q('h', true), q('i', true), q('j')]
  assert.deepEqual(f.radioDraw(items, 8, 5).map(x => x.id), ['a', 'c', 'e', 'f', 'h', 'b', 'd', 'g'])
  assert.deepEqual(f.radioDraw([q('a'), q('b', true)], 8).map(x => x.id), ['b', 'a'])
  assert.equal(f.radioDraw([...'abcdefgh'].map(id => q(id, true)).concat(q('z')), 8, 5).filter(x => x.popular).length, 7)
  // Each fan now sees 20 messages, half of them the widely covered ones.
  const many = Array.from({ length: 40 }, (_, i) => q('m' + i, i % 3 === 0))
  assert.equal(f.radioDraw(many).length, 20)
  assert.equal(f.radioDraw(many).filter(x => x.popular).length, 10)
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


test('derived relationships cannot inflate loyalty or change a fan type', () => {
  const answers = { driverPodium: ['AAA', 'DDD', 'CCC'], teamPodium: ['Mercedes', 'Ferrari', 'McLaren'], social: 'Ferrari' }
  const derived = { ...answers, relF1: 'Garage Exclusive', relTeam: { team: 'Mercedes', status: 'Garage Exclusive' } }
  assert.deepEqual(f.fanTypes(answers, props), f.fanTypes(derived, props))
  assert.ok(!f.fanTypes(derived, props).some(t => t.key === 'loyalist'))
})

test('watching no weekends cannot make an Analyst, Night Owl or Big Heart', () => {
  const result = f.fanTypes({ weekends: 0, live: true, tz: 'America/Los_Angeles', sessions: { practice: true, qualifying: true, race: true } }, props)
  assert.deepEqual(result.map(t => t.key), ['mystery'])
  assert.equal(f.relationship({ weekends: 0 }, props).f1, 'Pit Wall Observer')
})

test('Night Owl needs explicit live race viewing, not inferred defaults', () => {
  const night = { ...props, calendar: Array.from({ length: 10 }, (_, i) => ({ ...calendar[1], round: i + 1 })) }
  for (const extra of [{}, { live: true }, { sessions: { race: true } }, { live: true, sessions: { race: false } }]) {
    assert.ok(!f.fanTypes({ weekends: 10, tz: 'America/Los_Angeles', ...extra }, night).some(t => t.key === 'owl'))
  }
  assert.equal(f.fanTypes({ weekends: 10, tz: 'America/Los_Angeles', live: true, sessions: { race: true } }, night)[0].key, 'owl')
})

test('one close tip does not automatically beat season-long viewing evidence', () => {
  const result = f.fanTypes({ weekends: 3, sessions: { practice: true, qualifying: true }, tip: { driver: 'BBB', guess: 12 } }, props)
  assert.equal(result[0].key, 'analyst')
  assert.ok(result.some(t => t.key === 'prophet'))
})

test('a normal overlap between driver and team podiums does not exclude Neutral', () => {
  const wider = { ...props, drivers: [...props.drivers, fd('EEE', 'Red Bull Racing', 5), fd('FFF', 'Williams', 7)] }
  const result = f.fanTypes({ driverPodium: ['AAA', 'CCC', 'DDD'], teamPodium: ['Mercedes', 'Red Bull Racing', 'Williams'] }, wider)
  assert.equal(result[0].key, 'neutral')
})

test('quiet races do not become chaos merely by being in the top third', () => {
  const quiet = { minutes: 90, replay: [], lead_changes: [], safety_car_laps: [] }
  assert.equal(f.chaosRaces({ 1: quiet, 2: quiet, 3: quiet }).size, 0)
})

test('team of the year wins over driver-team inference and skips invent no attachment', () => {
  const rel = f.relationship({ driverPodium: ['AAA'], teamPodium: ['Williams'], grades: { Williams: 9 } }, props)
  assert.equal(rel.team, 'Williams')
  assert.equal(rel.f1, 'Flexible Contract')
  assert.match(rel.why, /Your team of the year/)
  assert.equal(f.relationship({ driverPodium: ['AAA'] }, props).status, 'Contract Undisclosed')
})


test('a mixed completed quiz gets a balanced result, not the skipped-quiz fallback', () => {
  const mixed = { weekends: 1, driverPodium: ['AAA', 'CCC', 'DDD'], teamPodium: ['Williams', 'Ferrari', 'McLaren'], social: 'Red Bull Racing' }
  assert.equal(f.fanTypes(mixed, props)[0].key, 'neutral')
  assert.equal(f.fanTypes({}, props)[0].key, 'mystery')
})

test('each substantive fan type is reachable from a distinct, explainable answer pattern', () => {
  const extended = { ...props,
    drivers: [...props.drivers, fd('EEE', 'Williams', 15), fd('FFF', 'Haas', 16)],
    season: { ...props.season, team_standings: [...standings, { team: 'Haas', position: 6, points: 10 }, { team: 'Alpine', position: 7, points: 5 }] },
    calendar: Array.from({ length: 10 }, (_, i) => ({ ...calendar[1], round: i + 1 })),
  }
  const patterns = {
    loyalist: { driverPodium: ['AAA'], teamPodium: ['Mercedes'], social: 'Mercedes' },
    chaos: { racePodium: [2, 1, 3], moment: 'comeback-2-AAA' },
    optimist: { grades: Object.fromEntries(standings.map(t => [t.team, 10])) },
    tough: { grades: Object.fromEntries(standings.map(t => [t.team, 1])) },
    neutral: { driverPodium: ['AAA', 'CCC', 'DDD'], teamPodium: ['Mercedes', 'Red Bull Racing', 'Williams'] },
    analyst: { weekends: 10, sessions: { practice: true, qualifying: true } },
    owl: { weekends: 10, live: true, tz: 'America/Los_Angeles', sessions: { race: true } },
    underdog: { driverPodium: ['BBB', 'EEE', 'FFF'], teamPodium: ['Williams', 'Haas', 'Alpine'] },
    prophet: { tip: { driver: 'BBB', guess: 12 } },
    heart: { slots: { roadTrip: 'AAA', karaoke: 'BBB', quiz: 'CCC' }, lifeSkip: ['a', 'b', 'c', 'd', 'e'], radio: 'r01' },
  }
  for (const [key, answers] of Object.entries(patterns)) {
    const result = f.fanTypes(answers, extended)
    assert.equal(result[0].key, key, `${key} should be reachable`)
    assert.ok(result[0].reasons.length > 0)
    assert.deepEqual(f.fanTypes(answers, extended), result)
  }
})


test('watching every race does not decide the relationship: equal attendance, different patterns', () => {
  const season22 = { ...props, calendar: Array.from({ length: 22 }, (_, i) => ({ ...calendar[0], round: i + 1 })) }
  const watched = { weekends: 22, live: true, sessions: { race: true, qualifying: true } }
  const love = f.relationship({ ...watched, driverPodium: ['AAA'], teamPodium: ['Mercedes'], tip: { driver: 'AAA', guess: 1 }, grades: { Mercedes: 9 } }, season22)
  const complicated = f.relationship({ ...watched, teamPodium: ['Mercedes'], grades: { Mercedes: 3 } }, season22)
  const open = f.relationship({ ...watched, driverPodium: ['AAA', 'CCC', 'DDD'], teamPodium: ['Williams', 'Ferrari', 'McLaren'] }, season22)
  assert.equal(love.f1, 'Garage Exclusive')
  assert.equal(complicated.f1, 'Under Investigation')
  assert.equal(open.f1, 'Free Agent')
  assert.equal(f.relationship(watched, season22).f1, 'Flexible Contract')
  assert.notEqual(f.relationship({ ...watched, live: false }, season22).f1, 'Garage Exclusive')
})

test('the full quiz receipt preserves every selection without inferred type or relationship', () => {
  const withLists = { ...props, shortlists: {
    moments: [{ id: 'moment1', round: 2, stat: 'A comeback', text: 'The race turned around.' }],
    radio: [{ id: 'radio1', text: 'Great job, everyone.', speaker: 'Ada' }],
    life: [{ id: 'life1', text: 'A paddock visit' }, { id: 'life2', text: 'A surprise announcement' }],
  }, raceNames: { 1: 'Australia', 2: 'China' }, drivers: props.drivers.map(d => d.code === 'BBB' ? { ...d, shocks: [{ id: 'shock1', driver: 'BBB', round: 2, outcome: 'podium' }] } : d) }
  const a = { sessions: { race: true, practice: false, qualifying: true, sprint: false }, weekends: 0, live: false,
    tz: 'Europe/London', driverPodium: ['BBB', 'AAA', 'CCC'], teamPodium: ['Williams', 'Mercedes', 'Ferrari'],
    tip: { driver: 'BBB', guess: 12 }, racePodium: [2, 1], moment: 'moment1', shock: { id: 'shock1' },
    radio: 'radio1', lifeKeep: ['life1'], lifeSkip: ['life2'], social: 'Williams', grades: { Williams: 9, Mercedes: 4 },
    slots: { roadTrip: 'BBB', karaoke: 'AAA', quiz: 'CCC' }, relF1: 'Garage Exclusive', relTeam: { team: 'Williams', status: 'Garage Exclusive' },
  }
  const receipt = f.quizReceipt(a, withLists), byId = Object.fromEntries(receipt.map(row => [row.id, row.items]))
  assert.equal(receipt.length, 15)
  assert.ok(receipt.every(row => typeof row.title === 'string' && row.title.length > 0))
  assert.deepEqual(byId.weekend, ['Qualifying, Grands Prix', '0 race weekends', 'Mostly catch-up'])
  assert.deepEqual(byId.drivers, ['P1: Ada BBB', 'P2: Ada AAA', 'P3: Ada CCC'])
  assert.deepEqual(byId.races, ['P1: China', 'P2: Australia'])
  assert.match(byId.tip[0], /Ada BBB: predicted 12th/)
  assert.match(byId.moment[0], /China: A comeback/)
  assert.match(byId.shock[0], /Ada BBB on the podium: China/)
  assert.match(byId.radio[0], /Great job, everyone/)
  assert.deepEqual(byId.life, ['Saw it coming: A paddock visit', 'No way: A surprise announcement'])
  assert.deepEqual(byId.grades, ['Williams: 9/10', 'Mercedes: 4/10'])
  assert.equal(byId.slots.length, 3)
  assert.doesNotMatch(JSON.stringify(receipt), /Garage Exclusive|relF1|relTeam|The Analyst/)
})

test('a skipped quiz receipt invents no defaults and missing shortlist items are explicit', () => {
  assert.ok(f.quizReceipt({}, props).every(row => row.items.length === 0))
  const rows = f.quizReceipt({ moment: 'removed', radio: 'removed', shock: { id: 'removed' } }, props)
  for (const key of ['moment', 'radio', 'shock']) assert.deepEqual(rows.find(row => row.id === key).items, ['Selection no longer available'])
})

// ------------------------------------------------------------------ you vs the fans, you vs a friend, next season

test('the results count weekends, team and race picks, and fan types, without raw answers', () => {
  const r = f.aggregate([{ weekends: 23, teamPodium: ['Mercedes'], racePodium: [2] }, { weekends: 5 }], a => a.weekends > 10 ? 'analyst' : 'owl')
  assert.deepEqual(r.counts.weekends, { 23: 1, 5: 1 })
  assert.deepEqual(r.counts.teamP1, { Mercedes: 1 })
  assert.deepEqual(r.counts.raceP1, { 2: 1 })
  assert.deepEqual(r.counts.type, { analyst: 1, owl: 1 })
  assert.equal(f.aggregate([{}], () => { throw new Error('bad set') }).counts.type, undefined)
})

test('crowd stats need ten answers, lead with the rarest, and only mention weekends when rare', () => {
  const sets = Array.from({ length: 20 }, (_, i) => ({ weekends: i + 4, racePodium: [i === 0 ? 1 : 2], teamPodium: [i < 12 ? 'Mercedes' : 'Ferrari'] }))
  const r = f.aggregate(sets, () => 'analyst')
  const stats = f.crowdStats({ weekends: 22, racePodium: [1], teamPodium: ['Mercedes'] }, r, n => n === 1 ? 'Australian GP' : 'Chinese GP')
  assert.deepEqual(stats.map(s => s.id), ['race', 'weekends', 'team'])
  assert.equal(stats[0].big, 'Only 5%')
  assert.match(stats[0].text, /the Australian GP first/)
  assert.equal(stats[1].big, 'Top 10%')
  assert.equal(stats[2].big, '60%')
  // Common answers aren't a stat: watching as much as most fans says nothing.
  assert.deepEqual(f.crowdStats({ weekends: 4 }, r, String), [])
  assert.deepEqual(f.crowdStats({ weekends: 18 }, r, String), [])
  assert.deepEqual(f.crowdStats({ weekends: 22 }, f.aggregate(sets.slice(0, 9)), String), [])
  assert.equal(f.typeShare(r, 'analyst'), 100)
  assert.equal(f.typeShare(f.aggregate(sets.slice(0, 9), () => 'owl'), 'owl'), null)
})

test('a challenge link round-trips, and drops anything this season does not know', () => {
  const known = { drivers: new Set(['NOR', 'VER']), teams: new Set(['McLaren']), rounds: new Set([1, 2]) }
  const code = f.encodeFriend({ k: 'analyst', d: 'NOR', t: 'McLaren', r: 2, w: 23, s: 'Free Agent' })
  assert.match(code, /^[A-Za-z0-9_-]+$/)
  assert.deepEqual(f.decodeFriend(code, known), { k: 'analyst', d: 'NOR', t: 'McLaren', r: 2, w: 23, s: 'Free Agent' })
  assert.deepEqual(f.decodeFriend(f.encodeFriend({ k: 'owl', d: 'XXX', t: 'Narnia', r: 99, w: 500, s: 'Best friends' }), known), { k: 'owl' })
  assert.equal(f.decodeFriend(f.encodeFriend({ k: 'wizard' }), known), null)
  assert.equal(f.decodeFriend('not-a-link!', known), null)
  assert.equal(f.decodeFriend(null, known), null)
  assert.equal(f.decodeFriend('a'.repeat(500), known), null)
})

test('a friend comparison names one thing you agree on and one you do not', () => {
  const label = { driver: c => ({ NOR: 'Norris', VER: 'Verstappen' })[c], race: r => `Round ${r}` }
  const cmp = f.compareFriend({ k: 'analyst', d: 'NOR', r: 1, w: 23 }, { k: 'owl', d: 'NOR', r: 2 }, label)
  assert.deepEqual(cmp.rows.map(r => [r.id, r.same]), [['driver', true], ['race', false]])
  assert.equal(cmp.same, 1)
  assert.equal(cmp.line, 'You both picked Norris. You disagree on the race.')
  assert.equal(f.compareFriend({ k: 'owl', d: 'NOR' }, { k: 'owl', d: 'NOR' }, label).line, 'Same picks across the board. Suspicious.')
  assert.equal(f.compareFriend({ k: 'owl', d: 'NOR' }, { k: 'owl', d: 'VER' }, label).line, 'You agree on nothing. Perfect.')
  assert.equal(f.compareFriend({ k: 'owl' }, { k: 'owl', d: 'VER' }, label).rows.length, 0)
})

test('the sign-off counts whole days to the next opener, and never goes negative', () => {
  assert.equal(f.NEXT_SEASON.date, '2027-03-14')
  assert.equal(f.daysUntil('2027-03-14', new Date('2026-12-07T23:59:00Z')), 97)
  assert.equal(f.daysUntil('2027-03-14', new Date('2027-03-14T08:00:00Z')), 0)
  assert.equal(f.daysUntil('2027-03-14', new Date('2027-04-01T00:00:00Z')), 0)
})

test('Big Heart needs company beyond the podium, not just a finished quiz', () => {
  const done = { lifeKeep: ['a', 'b'], lifeSkip: ['c', 'd', 'e'], radio: 'r01' }
  const same = f.fanTypes({ ...done, driverPodium: ['AAA', 'BBB', 'CCC'], slots: { roadTrip: 'AAA', karaoke: 'BBB', quiz: 'CCC' } }, props)
  assert.ok(!same.some(t => t.key === 'heart'))
  const one = f.fanTypes({ ...done, driverPodium: ['AAA'], slots: { roadTrip: 'BBB', karaoke: 'BBB', quiz: 'AAA' } }, props)
  assert.ok(!one.some(t => t.key === 'heart'))
  const wide = f.fanTypes({ ...done, driverPodium: ['AAA'], slots: { roadTrip: 'BBB', karaoke: 'CCC', quiz: 'AAA' } }, props).find(t => t.key === 'heart')
  assert.equal(wide.score, 0.65)
  assert.match(wide.reasons[0], /2 of the drivers you’d spend a day with aren’t on your podium/)
})

test('the poster reads the fan’s answers back as a few connected sentences', () => {
  const read = a => f.seasonRead(a, props, 0)
  assert.deepEqual(read({ driverPodium: ['AAA'], teamPodium: ['Mercedes'] }), [`${w.surname('Ada AAA')} and Mercedes at the top of both your podiums. Loyal, and we respect it.`])
  assert.match(read({ driverPodium: ['CCC'] })[0], /They finished 4th\. That’s love, not maths\.$/)
  assert.match(read({ driverPodium: ['DDD'] })[0], /finished 3rd for real\. Close enough\.$/)
  // Topping the podium and correctly tipping 3rd are one driver: one sentence, not two that contradict.
  const both = read({ driverPodium: ['DDD'], tip: { driver: 'DDD', guess: 3 } })
  assert.equal(both.length, 1)
  assert.match(both[0], /topped your podium, but your pre-season tip had them 3rd\. The tip was right\. Show-off\.$/)
  assert.match(read({ tip: { driver: 'CCC', guess: 4 } })[0], /^You called .+ finishing 4th/)
  assert.deepEqual(read({ tip: { driver: 'CCC', guess: 3 } }), [])  // one place out is neither a call nor a miss worth mentioning
  assert.match(read({ driverPodium: ['AAA'], slots: { roadTrip: 'BBB' } })[1], /but .+ gets the road trip\.$/)
  assert.match(f.seasonRead({}, props, 130)[0], /^About 130 hours of F1 this year\. Basically a part-time job\.$/)
  assert.match(read({ racePodium: [2] })[0], /still not over the Chinese GP\.$/)
  // Three sentences at most, in order of what says the most about the fan.
  const full = f.seasonRead({ driverPodium: ['CCC'], tip: { driver: 'BBB', guess: 1 }, slots: { roadTrip: 'AAA' }, racePodium: [1] }, props, 60)
  assert.equal(full.length, 3)
  assert.match(full[1], /tipped .+ for 1st\. They finished 12th/)
})

test('the poster says one sentence per driver when the top pick is also the tip', () => {
  const read = a => f.seasonRead(a, props, 0)
  assert.deepEqual(read({ driverPodium: ['AAA'], tip: { driver: 'AAA', guess: 1 } }), ['AAA was your number one, and you called the title before a wheel turned. Show-off.'])
  assert.deepEqual(read({ driverPodium: ['BBB'], tip: { driver: 'BBB', guess: 1 } }), ['You tipped BBB for 1st, then put them top of your podium. They finished 12th. That’s love, not maths.'])
  assert.deepEqual(read({ driverPodium: ['AAA'], tip: { driver: 'AAA', guess: 9 } }), ['You tipped AAA for 9th, then put them top of your podium. They finished 1st. Glad you came round.'])
  assert.deepEqual(read({ driverPodium: ['DDD'], tip: { driver: 'DDD', guess: 10 } }), ['You tipped DDD for 10th, then put them top of your podium. They finished 3rd. Close enough.'])
  // A tip about someone else is still its own sentence.
  assert.equal(read({ driverPodium: ['AAA'], tip: { driver: 'CCC', guess: 4 } }).length, 2)
  // Every top pick against every tip: the top driver is never the subject of two sentences.
  for (const top of props.drivers) for (const tip of props.drivers) for (let guess = 1; guess <= 20; guess++) {
    const lines = read({ driverPodium: [top.code], tip: { driver: tip.code, guess } })
    assert.ok(lines.filter(l => l.includes(top.code)).length <= 1, `${top.code} top, ${tip.code} tipped ${guess}: ${lines.join(' | ')}`)
  }
})

test('the status and the team line under it tell one story', () => {
  const rel = a => f.relationship(a, props)
  // A Loyalist is never told their picks have no exclusive deal.
  const loyal = { driverPodium: ['AAA', 'CCC', 'DDD'], tip: { driver: 'AAA', guess: 1 }, teamPodium: ['Mercedes', 'Williams', 'McLaren'], social: 'Mercedes' }
  assert.equal(f.fanTypes(loyal, props)[0].key, 'loyalist')
  assert.equal(rel(loyal).f1, 'Garage Exclusive')
  assert.equal(rel(loyal).teamLine, 'Your team of the year: Mercedes. You didn’t give them a grade.')
  // The headline already gave the grade: the team line does not repeat it.
  assert.equal(rel({ ...loyal, grades: { Mercedes: 9 } }).teamLine, '')
  assert.equal(rel({ teamPodium: ['Mercedes'], grades: { Mercedes: 3 } }).f1, 'Under Investigation')
  assert.equal(rel({ teamPodium: ['Mercedes'], grades: { Mercedes: 3 } }).teamLine, '')
  // Exclusive, but a 7 is not a 9.
  assert.match(rel({ driverPodium: ['AAA'], tip: { driver: 'AAA', guess: 1 }, teamPodium: ['Mercedes'], grades: { Mercedes: 7 } }).teamLine, /^Loyal, not blind\. .+7\/10/)
  // Loyal to one garage, team of the year another.
  const twist = rel({ driverPodium: ['AAA'], tip: { driver: 'AAA', guess: 1 }, social: 'Mercedes', teamPodium: ['Williams'], grades: { Williams: 9 } })
  assert.match(twist.f1Why, /point to Mercedes/)
  assert.match(twist.teamLine, /^Plot twist\. Your team of the year: Williams/)
  // A Free Agent with one favourite team: the team is the exception, not a clashing label.
  const free = rel({ driverPodium: ['AAA', 'CCC', 'DDD'], tip: { driver: 'AAA', guess: 2 }, teamPodium: ['Williams', 'Ferrari', 'McLaren'], social: 'Ferrari', grades: { Williams: 9 } })
  assert.equal(free.f1, 'Free Agent')
  assert.match(free.teamLine, /^One garage still has your heart\. /)
  // No team line ever names a different status from the headline outright.
  for (const r of [rel(loyal), twist, free]) assert.doesNotMatch(r.teamLine, /Team status/)
})

test('the shock question is a hand-picked list of real surprises, and old model picks stay readable', async () => {
  const { readFile } = await import('node:fs/promises')
  const data = JSON.parse(await readFile(new URL('../src/data/wrapped/fan-shortlists-2026.json', import.meta.url), 'utf8'))
  const live = f.approvedOnly(data).shocks
  assert.ok(live.length >= 6)
  assert.equal(new Set(live.map(s => s.id)).size, live.length)
  assert.ok(live.every(s => s.label && s.stat && s.line && s.id.length <= 20))
  // A season-long surprise, not only single races.
  assert.ok(live.some(s => s.sub === 'The season'))
  assert.deepEqual(f.approvedOnly({ shocks: [{ id: 'x', label: '', sub: '', stat: '', line: '', source: '', approved: true }] }).shocks, [])
  const picked = f.quizReceipt({ shock: { id: 's-pia-winless' } }, { ...props, shortlists: { radio: [], life: [], moments: [], shocks: live, letdowns: [] } })
  assert.deepEqual(picked.find(r => r.id === 'shock').items, ['Piastri goes the whole season without a win: The season'])
})

test('the letdown question is checked against its own list, counted, and kept on the receipt', async () => {
  const { readFile } = await import('node:fs/promises')
  const data = JSON.parse(await readFile(new URL('../src/data/wrapped/fan-shortlists-2026.json', import.meta.url), 'utf8'))
  const lists = f.approvedOnly(data)
  assert.ok(lists.letdowns.length >= 4)
  // Nothing is both a surprise and a letdown.
  assert.equal(lists.letdowns.filter(l => lists.shocks.some(s => s.label === l.label)).length, 0)
  const known = { drivers: new Set(), teams: new Set(), rounds: new Set(), moments: new Set(), shocks: new Set(), letdowns: new Set(['l-aston']), radio: new Set(), life: new Set() }
  assert.deepEqual(f.cleanAnswers({ letdown: 'l-aston' }, known), { letdown: 'l-aston' })
  assert.deepEqual(f.cleanAnswers({ letdown: 'l-nope' }, known), {})
  assert.equal(f.aggregate([{ letdown: 'l-aston' }, { letdown: 'l-aston' }]).counts.letdown['l-aston'], 2)
  const rows = f.quizReceipt({ letdown: 'l-aston' }, { ...props, shortlists: lists })
  assert.deepEqual(rows.find(r => r.id === 'letdown').items, ['Aston Martin score 7 points all year: The season'])
})

test('photo of the year only offers photos with a link to where they were published', async () => {
  const { readFile } = await import('node:fs/promises')
  const data = JSON.parse(await readFile(new URL('../src/data/wrapped/fan-shortlists-2026.json', import.meta.url), 'utf8'))
  const photos = f.approvedOnly(data).photos
  assert.ok(photos.length >= 4)
  assert.ok(photos.every(ph => ph.source.startsWith('https://') && ph.credit))
  const unlinked = { id: 'p-x', label: 'x', sub: 'x', stat: 'x', line: 'x', credit: 'x', source: 'F1 Bulletin', approved: true }
  assert.deepEqual(f.approvedOnly({ photos: [unlinked] }).photos, [])
  const known = { drivers: new Set(), teams: new Set(), rounds: new Set(), moments: new Set(), shocks: new Set(), letdowns: new Set(), photos: new Set([photos[0].id]), radio: new Set(), life: new Set() }
  assert.deepEqual(f.cleanAnswers({ photo: photos[0].id }, known), { photo: photos[0].id })
  assert.deepEqual(f.cleanAnswers({ photo: 'p-made-up' }, known), {})
})
