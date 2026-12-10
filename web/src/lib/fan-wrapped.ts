// Fan Wrapped: the fan plays through the season, every answer is met by the fan vote
// and the race data. Pure, so every rule here is tested (tests/fan-wrapped.test.mjs).
import { ordinal, percent, surname, type WrappedDriver } from './wrapped'

export type FanRace = { minutes: number | null; replay: string[][]; lead_changes: number[]; safety_car_laps: number[] }
export type FanMoment = { id: string; kind: 'comeback' | 'climb' | 'late_lead'; round: number; drivers: string[]; grid?: number; finish?: number; lap?: number; laps_left?: number }
export type FanSeasonData = {
  races: Record<string, FanRace>
  safety_car_gains: Record<string, number>
  team_standings: { team: string; points: number; position: number }[]
  pair_laps: Record<string, number>
  moments: FanMoment[]
}
export type CalendarRound = { round: number; name: string; circuit: string; start: string; sprint: boolean; raced: boolean }
export type FanDriver = {
  code: string; slug: string; name: string; team: string; teams: string[]; position: number; points: number
  hook: string; mate: { code: string; quali: [number, number]; races: [number, number] } | null
  lost_points: number; shocks: Shock[]
  setbacks?: {
    results: WrappedDriver['shape']; retirements: WrappedDriver['what_if']
    reports?: { round: number; lap: number | null; message: string }[] | null
    circumstances?: { round: number; safety_car_laps: number }[]
  }
}
export type Shock = { id: string; driver: string; round: number; outcome: 'win' | 'podium'; finish: number; probability: number; voice: 'published' | 'live' | 'replay' }
/** A hand-approved shortlist item: a radio quote (≤ 15 words) or a real-life moment. */
export type ShortItem = { id: string; text: string; speaker?: string; drivers: string[]; round?: number; date?: string; note?: string; source: string; approved: boolean; popular?: boolean; explicit?: boolean; transcript?: boolean }
/** One headline moment per race, written from the race data so every race has a story. */
export type RaceMoment = { id: string; round: number; kind: 'first' | 'comeback' | 'battle' | 'control' | 'drama'; stat: string; text: string; source: string; approved: boolean; link?: string }
const MOMENT_KINDS = ['first', 'comeback', 'battle', 'control', 'drama']
/** A hand-picked "didn't see that coming" result: a race (its id matches the model's shock, so the odds can be shown) or the season. */
export type PickedShock = { id: string; label: string; sub: string; stat: string; line: string; source: string; approved: boolean; credit?: string; round?: number; link?: string; image?: string }
export type Shortlists = { radio: ShortItem[]; life: ShortItem[]; moments: RaceMoment[]; shocks: PickedShock[]; letdowns: PickedShock[]; photos: PickedShock[]; previews: Record<string, LinkPreview> }
/** The publisher's own link preview (og:image, title, site), shown the way social apps show a shared link. */
export type LinkPreview = { site: string; title: string; image: string }
/** A screen switches on only with enough approved items. */
export const SHORTLIST_MIN = { radio: 8, life: 8 }
export const LIFE_DECK = 14
/** The radio bracket: mostly the widely covered quotes, plus a few deeper cuts, in the order given. */
export function radioDraw<T extends { popular?: boolean }>(ordered: T[], size = 20, popularSlots = 10): T[] {
  const hits = ordered.filter(x => x.popular), rest = ordered.filter(x => !x.popular)
  const take = Math.min(hits.length, Math.max(popularSlots, size - rest.length))
  return [...hits.slice(0, take), ...rest.slice(0, size - take), ...hits.slice(take)].slice(0, size)
}
export function approvedOnly(s: { radio?: ShortItem[]; life?: ShortItem[]; moments?: (Omit<RaceMoment, 'kind'> & { kind: string })[]; shocks?: PickedShock[]; letdowns?: PickedShock[]; photos?: PickedShock[]; previews?: Record<string, LinkPreview> }): Shortlists {
  const ok = (x: ShortItem) => x.approved === true && typeof x.text === 'string' && x.text.length > 0
  const radio = (s.radio ?? []).filter(x => ok(x) && x.text.split(/\s+/).length <= 15)
  return { radio, life: (s.life ?? []).filter(ok), moments: (s.moments ?? []).filter((m): m is RaceMoment => m.approved === true && m.text?.length > 0 && MOMENT_KINDS.includes(m.kind)).map(safeLinks),
    shocks: (s.shocks ?? []).filter(picked).map(safeLinks), letdowns: (s.letdowns ?? []).filter(picked).map(safeLinks),
    // A photo is only offered with its image and a link to where it was published.
    photos: (s.photos ?? []).filter(x => picked(x) && https(x.source)).map(safeLinks),
    previews: Object.fromEntries(Object.entries(s.previews ?? {}).filter(([url, v]) => /^https:\/\//.test(url) && /^https:\/\//.test(v?.image ?? '') && !!v.title)) }
}
const https = (u?: string) => typeof u === 'string' && /^https:\/\//.test(u)
/** Links and images are kept only when they are https. */
function safeLinks<T extends { link?: string; image?: string }>(x: T): T {
  const out = { ...x }
  if (!https(out.link)) delete out.link
  if (!https(out.image)) delete out.image
  return out
}
/** The picture for a moment, surprise or letdown: its own photo, or the preview image of the article it links to. */
export function pictureOf(x: { link?: string; image?: string } | undefined, previews: Record<string, LinkPreview> = {}): string | undefined {
  return x?.image ?? (x?.link ? previews[x.link]?.image : undefined)
}
const picked = (x: PickedShock) => x.approved === true && x.label?.length > 0 && /^[A-Za-z0-9-]{1,20}$/.test(x.id)

export type FanProps = { calendar: CalendarRound[]; drivers: FanDriver[]; teams: string[]; season: FanSeasonData; raceNames: Record<number, string>; shortlists?: Shortlists }

export type Sessions = { practice: boolean; qualifying: boolean; sprint: boolean; race: boolean }
export type Luck = 'lucky' | 'unlucky'
export type Answers = {
  sessions?: Sessions; weekends?: number; live?: boolean; tz?: string
  driverPodium?: string[]; tip?: { driver: string; guess: number }; teamPodium?: string[]
  racePodium?: number[]; moment?: string; bracket?: string[]; shock?: { id: string; guess?: number }; letdown?: string; photo?: string
  radio?: string; radioBracket?: string[]; lifeKeep?: string[]; lifeSkip?: string[]
  social?: string; luck?: Record<string, Luck>; grades?: Record<string, number>
  relF1?: string; relTeam?: { team: string; status: string }; slots?: Record<string, string>; duo?: string[]
}

// Legacy values remain valid for saved anonymous answers; new results use F1-specific labels.
export const RELATIONSHIPS = ['In love', 'It’s complicated', 'Thinking of leaving', 'Here for the drama', 'Just met', 'Committed, on catch-up', 'On your own terms', 'Watching from the sidelines', 'Keeping us guessing', 'Open relationship', 'Long-distance relationship', 'Race-day romance', 'Garage Exclusive', 'Under Investigation', 'Free Agent', 'Flyaway Faithful', 'Chaos Contract', 'Sunday Seat', 'Flexible Contract', 'Pit Wall Observer', 'Contract Undisclosed']
export const SLOTS = [['roadTrip', 'Road trip'], ['karaoke', 'Karaoke night'], ['quiz', 'Pub quiz']] as const
export const PODIUM_POINTS = [25, 18, 15]
const RACE_POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1]

// ------------------------------------------------------------------ Lap 1: weekends

/** Minutes of each session we count (spec §3.1); races use the real race length. */
export const SESSION_MIN = { practice: 60, qualifying: 60, sprintQualifying: 45, sprint: 30 }

/** Estimated session minutes for the same share of race weekends, not a claim about which races the fan watched. */
export function sessionBreakdown(s: Sessions, weekends: number, calendar: CalendarRound[], races: Record<string, FanRace>) {
  if (!calendar.length || weekends <= 0) return []
  const known = Object.values(races).map(r => r.minutes).filter((m): m is number => m !== null).sort((a, b) => a - b)
  const typical = known[Math.floor(known.length / 2)] ?? 110
  const share = Math.min(weekends, calendar.length) / calendar.length
  const sprintCount = calendar.filter(c => c.sprint).length
  return [
    { key: 'practice', label: 'Practice', minutes: s.practice ? calendar.reduce((n, c) => n + SESSION_MIN.practice * (c.sprint ? 1 : 3), 0) * share : 0 },
    { key: 'qualifying', label: sprintCount ? 'Qualifying + sprint qualifying' : 'Qualifying', minutes: s.qualifying ? (calendar.length * SESSION_MIN.qualifying + sprintCount * SESSION_MIN.sprintQualifying) * share : 0 },
    { key: 'sprint', label: 'Sprints', minutes: s.sprint ? sprintCount * SESSION_MIN.sprint * share : 0 },
    { key: 'race', label: 'Grands Prix', minutes: s.race ? calendar.reduce((n, c) => n + (races[c.round]?.minutes ?? typical), 0) * share : 0 },
  ].filter(row => s[row.key as keyof Sessions] && (row.key !== 'sprint' || sprintCount > 0))
}

/** About how many hours the fan's weekend habit adds up to across the season. */
export function hoursWatched(s: Sessions, weekends: number, calendar: CalendarRound[], races: Record<string, FanRace>) {
  return Math.round(sessionBreakdown(s, weekends, calendar, races).reduce((n, row) => n + row.minutes, 0) / 60)
}

const PIT_STOP_SECONDS = 2.5
const fmt = (n: number, digits = 0) => n.toLocaleString('en-GB', { maximumFractionDigits: digits })

/** Every Grand Prix run so far, back to back, in hours (real race lengths where known). */
export function seasonRaceHours(calendar: CalendarRound[], races: Record<string, FanRace>) {
  return calendar.reduce((n, c) => n + (races[c.round]?.minutes ?? 0), 0) / 60
}

/** One racing yardstick for the headline, chosen by how big the total is. */
export function hoursComparison(hours: number, raceHours = 0) {
  if (hours < 3) return 'About one Grand Prix and the build-up. Easing in.'
  if (raceHours > 0 && hours >= raceHours * 1.2) return `More F1 than the drivers actually raced: every Grand Prix of the season, back to back, is ${fmt(raceHours)} hours.`
  if (hours >= 24) return `That’s ${fmt(hours / 24, 1)} Le Mans 24 Hours, back to back. Without a co-driver.`
  return `Long enough for ${fmt(Math.round(hours * 3600 / PIT_STOP_SECONDS / 100) * 100)} pit stops. At ${PIT_STOP_SECONDS} seconds each.`
}

/** Three quick yardsticks for the hours card. */
export function hoursYardsticks(hours: number, raceHours = 0) {
  return [
    { value: fmt(Math.round(hours * 3600 / PIT_STOP_SECONDS / 100) * 100), label: `pit stops at ${PIT_STOP_SECONDS} s` },
    { value: `${fmt(hours / 24, 1)}×`, label: 'Le Mans 24 Hours' },
    ...(raceHours > 0 ? [{ value: `${fmt(hours / raceHours, 1)}×`, label: 'every 2026 GP back to back' }] : []),
  ]
}

/** Local hour (0–23, fractional) of a UTC start in an IANA time zone. */
export function localHour(utc: string, tz: string) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(utc))
  const get = (t: string) => Number(parts.find(p => p.type === t)?.value ?? 0)
  return get('hour') + get('minute') / 60
}
export const isNight = (hour: number) => hour >= 23 || hour < 6
export function alarms(calendar: CalendarRound[], tz: string) {
  return calendar.filter(c => isNight(localHour(c.start, tz))).length
}

// ------------------------------------------------------------------ Votes

/** Fans' Championship: 25/18/15 per podium vote. */
export function podiumTable(podiums: string[][]) {
  const points = new Map<string, number>()
  for (const p of podiums) p.forEach((id, i) => points.set(id, (points.get(id) ?? 0) + (PODIUM_POINTS[i] ?? 0)))
  return [...points].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([id, pts]) => ({ id, points: pts }))
}

export const MIN_VOTES = 10
/** "You and 9% of fans…" only once a question has enough answers (spec §6). */
export function fanShare(count: number, total: number) {
  if (total < MIN_VOTES) return null
  return Math.round(count / total * 100)
}

// ------------------------------------------------------------------ Lap 3: races

/** The 8 moments a fan's bracket draws from the shortlist: the top 4, then 4 spread through the rest. */
export function bracketDraw<T>(items: T[], size = 8): T[] {
  if (items.length <= size) return items
  const head = items.slice(0, size / 2), rest = items.slice(size / 2), step = rest.length / (size / 2)
  return [...head, ...Array.from({ length: size / 2 }, (_, i) => rest[Math.floor(i * step)])]
}

export function momentText(m: FanMoment, name: (c: string) => string, race: string) {
  const who = name(m.drivers[0])
  if (m.kind === 'late_lead') return `${who} took the lead from ${name(m.drivers[1])} with ${m.laps_left} ${m.laps_left === 1 ? 'lap' : 'laps'} to go at the ${race}.`
  if (m.kind === 'comeback') return `${who} ${m.finish === 1 ? 'won' : `finished ${ordinal(m.finish!)}`} the ${race} from ${ordinal(m.grid!)} on the grid.`
  return `${who} climbed from ${ordinal(m.grid!)} to ${ordinal(m.finish!)} at the ${race}.`
}
export const momentNumber = (m: FanMoment) => m.kind === 'late_lead' ? `Lap ${m.lap}` : `${ordinal(m.grid!)} → ${ordinal(m.finish!)}`

/** Shocks for "guess the odds": only forecasts we can stand behind (spec §3.3). */
export function shocksFor(d: Pick<WrappedDriver, 'code' | 'model'>, limit = 0.2): Shock[] {
  return d.model.series.flatMap(p => {
    const fair = (p as { fair?: boolean }).fair !== false
    if (!fair || !p.finish || p.finish > 3 || !['Finished', 'Lapped'].includes(p.status)) return []
    const outcome = p.finish === 1 ? 'win' as const : 'podium' as const
    const probability = outcome === 'win' ? p.win : p.podium
    if (probability === null || probability >= limit) return []
    return [{ id: `${d.code}-${p.round}`, driver: d.code, round: p.round, outcome, finish: p.finish, probability,
      voice: p.live && p.published ? 'published' as const : p.live ? 'live' as const : 'replay' as const }]
  })
}
export function shockVoice(s: Shock) {
  return s.voice === 'published' ? 'We gave it' : s.voice === 'live' ? 'Before lights out, our model gave it' : 'A replay of our model gave it'
}
export function oddsVerdict(s: Shock) {
  const model = s.probability * 100
  const tail = model < 5 ? 'We didn’t see it coming either.' : model < 12 ? 'A long shot, even for us.' : 'We thought it could happen. You didn’t.'
  return `${shockVoice(s)} ${percent(s.probability)}. ${tail}`
}

// ------------------------------------------------------------------ Lap 5: verdicts

/** Potential points at retirement: what a driver would have scored had they held the top-ten place they were in when they retired. Hypothetical, not certain. */
export function lostPoints(whatIf: { position_when_out: number | null }[]) {
  return whatIf.reduce((sum, w) => sum + (w.position_when_out && w.position_when_out <= 10 ? RACE_POINTS[w.position_when_out - 1] : 0), 0)
}

/** A luck score from −1 to +1: Safety Car places gained or lost, minus half the potential points at retirement (so one lost win, 25 points, weighs about a dozen Safety Car places), scaled across the grid. */
export function luckMarkers(drivers: Pick<FanDriver, 'code' | 'lost_points'>[], gains: Record<string, number>) {
  const raw = drivers.map(d => ({ code: d.code, value: (gains[d.code] ?? 0) - d.lost_points / 2 }))  // a lost win (25 points) outweighs a dozen Safety Car places
  const max = Math.max(...raw.map(r => Math.abs(r.value)), 1)
  return Object.fromEntries(raw.map(r => [r.code, Math.round(r.value / max * 100) / 100]))
}
/** The luckiest and unluckiest drivers by the data, most extreme first. */
export function luckRanking(drivers: Pick<FanDriver, 'code' | 'lost_points'>[], gains: Record<string, number>, n = 3) {
  const m = luckMarkers(drivers, gains), all = Object.entries(m).sort((x, y) => y[1] - x[1])
  return { lucky: all.filter(([, v]) => v > 0).slice(0, n), unlucky: all.filter(([, v]) => v < 0).reverse().slice(0, n), markers: m }
}
export function luckVerdict(pick: Luck, marker: number, name: string) {
  if (Math.abs(marker) < 0.15) return `The data says ${name} was neither, really.`
  const data: Luck = marker > 0 ? 'lucky' : 'unlucky'
  return data === pick ? `The data agrees about ${name}.` : `The data had ${name} down as ${data}. Hmm.`
}

export function letter(grade: number) {
  return grade >= 9 ? 'A' : grade >= 7 ? 'B' : grade >= 5 ? 'C' : grade >= 4 ? 'D' : grade >= 3 ? 'E' : 'F'
}
/** The grade the real standings would give: P1 a 10, the last team a 2. */
export function standingsGrade(position: number, teams: number) {
  return Math.round((10 - (position - 1) * 8 / Math.max(teams - 1, 1)) * 10) / 10
}
/** Average of grade minus what the standings say. */
export function gradeLean(grades: Record<string, number>, standings: FanSeasonData['team_standings']) {
  const rows = standings.filter(t => grades[t.team] !== undefined)
  if (!rows.length) return 0
  return rows.reduce((s, t) => s + grades[t.team] - standingsGrade(t.position, standings.length), 0) / rows.length
}
/** The team the fan disagrees with the standings about most, in fan words. */
export function biggestDisagreement(grades: Record<string, number>, standings: FanSeasonData['team_standings']) {
  const graded = standings.filter(t => grades[t.team] !== undefined)
  if (graded.length < 2 || new Set(graded.map(t => grades[t.team])).size < 2) return null  // no ranking given, nothing to disagree with
  // Equal grades share a rank (the middle of their group), so ties never invent an order.
  const vals = graded.map(t => grades[t.team])
  const fanRank = (g: number) => vals.filter(v => v > g).length + (vals.filter(v => v === g).length + 1) / 2
  const realRank = new Map([...graded].sort((a, b) => a.position - b.position).map((t, i) => [t.team, i + 1]))
  const worst = graded.map(t => ({ ...t, gap: realRank.get(t.team)! - fanRank(grades[t.team]) }))
    .sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap) || a.position - b.position)[0]
  if (!worst || Math.abs(worst.gap) < 2) return null
  const g = grades[worst.team]
  return { team: worst.team, line: worst.gap > 0 ? `You gave ${worst.team} a ${g}. They finished ${ordinal(worst.position)}. Optimist.` : `You gave ${worst.team} a ${g}. They finished ${ordinal(worst.position)}. Tough crowd.` }
}

// ------------------------------------------------------------------ Lap 6: relationship status, read from the answers

/** The garage most of a fan's team-linked picks (driver of the year, tip, team of the year, social) point to: the Loyalist rule, shared with the status so the two never disagree. */
export function loyalTo(a: Answers, teamOf: (code?: string) => string | undefined) {
  const linked = [teamOf(a.driverPodium?.[0]), teamOf(a.tip?.driver), a.teamPodium?.[0], a.social].filter((t): t is string => !!t)
  const counts = new Map<string, number>(); linked.forEach(t => counts.set(t, (counts.get(t) ?? 0) + 1))
  const [team, n] = [...counts].sort((x, y) => y[1] - x[1])[0] ?? ['', 0]
  return { team, n, loyal: linked.length >= 3 && n / linked.length >= 0.75 }
}

/** Your status with F1 and with your team, worked out from how you watched and how you graded (never asked directly). */
export function relationship(a: Answers, p: Pick<FanProps, 'calendar' | 'drivers' | 'season'>) {
  const all = p.calendar.filter(c => c.raced).length || p.calendar.length
  const w = a.weekends === undefined ? undefined : Math.max(0, Math.min(a.weekends, all))
  const teamOf = (code?: string) => p.drivers.find(d => d.code === code)?.team
  const team = a.teamPodium?.[0] ?? teamOf(a.driverPodium?.[0])
  const g = team ? a.grades?.[team] : undefined
  // Attendance is not affection. Only independent, explicit picks establish a garage attachment.
  const core = [teamOf(a.driverPodium?.[0]), a.teamPodium?.[0], teamOf(a.tip?.driver)].filter(Boolean)
  const aligned = team ? core.filter(t => t === team).length : 0
  const spread = new Set([...(a.driverPodium ?? []).map(teamOf), ...(a.teamPodium ?? []), a.social].filter(Boolean)).size
  const wild = chaosRaces(p.season.races)
  const drama = (a.racePodium ?? []).filter(r => wild.has(r)).length >= 2
  const nights = a.tz && a.live === true && a.sessions?.race === true && w && all
    ? Math.round(alarms(p.calendar.filter(c => c.raced), a.tz) * w / all) : 0
  const loyal = loyalTo(a, teamOf)
  const loyalGrade = loyal.loyal ? a.grades?.[loyal.team] : undefined
  const [f1, f1Why, f1Team] = team && g !== undefined && g <= 4 && aligned >= 1
    ? ['Under Investigation', `You put ${team} on top, but gave them ${g}/10.`, team]
    : aligned >= 3 && g !== undefined && g >= 7
    ? ['Garage Exclusive', `Your driver, team and pre-season picks all point to ${team}, and you gave them ${g}/10.`, team]
    // The Loyalist's rule: most picks in one garage is exclusive, whatever else is said.
    : loyal.loyal
    ? ['Garage Exclusive', `${loyal.n} of your driver, team, tip and social picks point to ${loyal.team}${loyalGrade !== undefined ? `, and you gave them ${loyalGrade}/10` : ''}.`, loyal.team]
    : spread >= 4
    ? ['Free Agent', `Your driver, team and social picks span ${spread} garages.`]
    : nights >= 3
    ? ['Flyaway Faithful', `About ${nights} of your live race starts fell between 11 pm and 6 am.`]
    : drama
    ? ['Chaos Contract', 'At least two of your race picks were among the busiest for Safety Cars and lead changes.']
    : w === 0
    ? ['Pit Wall Observer', 'No race weekends watched. You can still have opinions.']
    : w !== undefined && w > 0 && a.sessions?.race && !a.sessions.practice && !a.sessions.qualifying && !a.sessions.sprint
    ? ['Sunday Seat', 'You selected the races, without the other weekend sessions.']
    : core.length > 0 || w !== undefined
    ? ['Flexible Contract', 'Your answers don’t establish one exclusive attachment.']
    : ['Contract Undisclosed', 'You haven’t given us enough signals to read this yet.']
  if (!team) return { f1, f1Why, team: undefined, status: undefined, why: '', teamLine: '' }
  const picked = a.teamPodium?.[0] ? `Your team of the year: ${team}.` : `Your driver of the year raced for ${team}.`
  const [status, why] = g === undefined ? ['Contract Undisclosed', `${picked} You didn’t give them a grade.`]
    : g >= 8 ? ['Garage Exclusive', `${picked} You gave them ${g}/10.`]
    : g <= 4 ? ['Under Investigation', `${picked} But only ${g}/10. High expectations.`]
    : ['Flexible Contract', `${picked} A ${g}/10: appreciation, with room for improvement.`]
  return { f1, f1Why, team, status, why, teamLine: teamLine(f1, f1Team, f1Why, team, status, why) }
}

/** The team line under a status. It reads as part of the same story: never a second label that clashes with the headline, never the headline's grade said twice. */
function teamLine(f1: string, f1Team: string | undefined, f1Why: string, team: string, status: string, why: string) {
  const headlineIsThisTeam = f1Team === team
  if (status === f1 && headlineIsThisTeam && /\d+\/10/.test(f1Why)) return ''
  if (f1 === 'Garage Exclusive' && !headlineIsThisTeam) return `Plot twist. ${why}`
  if (status === f1) return `Same deal with your team. ${why}`
  if (status === 'Contract Undisclosed') return why
  if (f1 === 'Garage Exclusive') return `Loyal, not blind. ${why}`
  const lead: Record<string, string> = {
    'Garage Exclusive': 'One garage still has your heart. ',
    'Under Investigation': 'One garage is under investigation, though. ',
    'Flexible Contract': 'Even your own team is on a rolling contract. ',
  }
  return (lead[status] ?? '') + why
}

// ------------------------------------------------------------------ Lap 6: duo

export function duoFact(a: FanDriver, b: FanDriver, pairLaps: Record<string, number>) {
  if (a.mate?.code === b.code) return `Teammates: ${surname(a.name)} out-qualified ${surname(b.name)} ${a.mate.quali[0]}–${a.mate.quali[1]} and finished ahead ${a.mate.races[0]}–${a.mate.races[1]} when both finished.`
  const laps = pairLaps[[a.code, b.code].sort().join('|')] ?? 0
  return laps ? `${surname(a.name)} and ${surname(b.name)} ran right next to each other for ${laps} laps this season.` : `${surname(a.name)} and ${surname(b.name)} barely crossed paths on track. A duo of opposites.`
}

// ------------------------------------------------------------------ Fan types (spec §3.4)

export const FAN_TYPES = [
  ['loyalist', 'The Loyalist', 'Your picks keep coming back to the same garage.'],
  ['chaos', 'The Chaos Enjoyer', 'You don’t want a procession. You want a plot twist.'],
  ['optimist', 'The Optimist', 'Every team is one upgrade away. You believe.'],
  ['tough', 'The Tough Marker', 'An 8 from you is a championship.'],
  ['neutral', 'The Neutral', 'You just love good racing.'],
  ['analyst', 'The Analyst', 'You watched FP2. On purpose.'],
  ['owl', 'The Night Owl', 'Your sleep schedule has a championship of its own.'],
  ['underdog', 'The Underdog Backer', 'You back the midfield. Respect.'],
  ['prophet', 'The Prophet', 'You saw it coming. Insufferable, but correct.'],
  ['heart', 'The Big Heart', 'You’re here for the people, not just the points.'],
  ['mystery', 'The Mystery Fan', 'You kept your cards close. Answer a few more and we’ll read you properly.'],
] as const
export type FanTypeKey = typeof FAN_TYPES[number][0]
export type FanTypeResult = { key: FanTypeKey; title: string; line: string; score: number; reasons: string[] }

const clamp = (x: number) => Math.max(0, Math.min(1, x))

/** The wildest third of the season: most Safety Car laps plus lead changes (almost every race had one or the other). */
export function chaosRaces(races: Record<string, FanRace>) {
  const ranked = Object.entries(races).map(([r, x]) => [Number(r), x.safety_car_laps.length + 2 * x.lead_changes.length] as const)
    .filter(([, activity]) => activity > 0)
    .sort((x, y) => y[1] - x[1] || x[0] - y[0])
  return new Set(ranked.slice(0, Math.ceil(ranked.length / 3)).map(([r]) => r))
}

export function fanTypes(a: Answers, p: FanProps): FanTypeResult[] {
  const driver = new Map(p.drivers.map(d => [d.code, d]))
  const teamOf = (code?: string) => code ? driver.get(code)?.team : undefined
  const topTeams = new Set(p.season.team_standings.filter(t => t.position <= 4).map(t => t.team))
  const scores: Record<FanTypeKey, [number, string[]]> = {} as never

  // Loyalist: team-linked answers pointing at one team.
  const { team: fav, n: favN, loyal } = loyalTo(a, teamOf)
  scores.loyalist = [loyal ? clamp(0.6 + (favN - 3) * 0.3) : 0, favN >= 3 ? [`${favN} of your picks point to ${fav}.`] : []]

  // Chaos Enjoyer: busy races of the year and a comeback or drama moment.
  const wild = chaosRaces(p.season.races)
  const chaotic = (a.racePodium ?? []).filter(r => wild.has(r))
  const kind = p.shortlists?.moments.find(m => m.id === a.moment)?.kind ?? p.season.moments.find(m => m.id === a.moment)?.kind
  const comeback = kind === 'comeback' || kind === 'drama'
  scores.chaos = [clamp(chaotic.length / 3 * 0.7 + (comeback ? 0.3 : 0)), [
    chaotic.length >= 2 ? `${chaotic.length} of your ${a.racePodium?.length} race picks were among the busiest for Safety Cars and lead changes.` : '',
    comeback ? 'Your best moment was pure chaos.' : ''].filter(Boolean)]

  // Optimist / Tough Marker: grades against the standings.
  const lean = a.grades && Object.keys(a.grades).length >= 5 ? gradeLean(a.grades, p.season.team_standings) : 0
  scores.optimist = [clamp((lean - 0.5) / 2), lean >= 1 ? [`Your team grades run ${lean.toFixed(1)} above the standings.`] : []]
  scores.tough = [clamp((-lean - 0.5) / 2), lean <= -1 ? [`Your team grades run ${Math.abs(lean).toFixed(1)} below the standings.`] : []]

  // Neutral: picks spread across many teams, no team twice on the driver podium.
  const podiumTeams = (a.driverPodium ?? []).map(teamOf).filter(Boolean)
  const spread = new Set([...podiumTeams, ...(a.teamPodium ?? [])]).size
  const repeat = podiumTeams.length !== new Set(podiumTeams).size
  // Wide podiums support neutrality; one overlap between a driver and team pick is normal.
  scores.neutral = [repeat || favN >= 3 ? 0 : clamp((spread - 4) / 2) * 0.75, spread >= 5 && !repeat ? [`Your podiums span ${spread} different teams.`] : []]

  // Analyst: actual practice and qualifying viewing, with extra weight for a full season.
  const homework = a.sessions?.practice && a.sessions?.qualifying && (a.weekends ?? 0) > 0, done = p.calendar.filter(c => c.raced).length, every = done > 0 && (a.weekends ?? 0) >= done
  scores.analyst = [clamp((homework ? 0.6 : 0) + (homework && every ? 0.25 : 0)), [homework ? 'You watch practice and qualifying.' : '', homework && every ? 'Every single weekend.' : ''].filter(Boolean)]

  // Night Owl: race starts between 23:00 and 06:00 local, but only if you actually got up for them: races watched, live.
  const raced = p.calendar.filter(c => c.raced)
  const watchShare = raced.length && a.weekends !== undefined ? Math.min(1, a.weekends / raced.length) : 0
  const night = a.tz ? alarms(raced, a.tz) : 0, upForIt = a.live === true && a.sessions?.race === true
  const nightsUp = Math.round(night * watchShare)
  scores.owl = [upForIt ? clamp(nightsUp / 6) : 0, upForIt && nightsUp >= 3 ? [`About ${nightsUp} of the races you watched started between 11 pm and 6 am for you.`] : []]

  // Underdog Backer: podium picks from outside the top four teams.
  const picks = [...podiumTeams, ...(a.teamPodium ?? [])]
  const under = picks.filter(t => t && !topTeams.has(t)).length
  // Seven of eleven teams sit outside the top four, so a random pick is an underdog 64% of the time.
  scores.underdog = [picks.length >= 4 ? clamp((under / picks.length - 0.6) * 2.5) : 0, under >= 3 ? [`${under} of your podium picks came from outside the top four teams.`] : []]

  // Prophet: called the pre-season tip's finish, or backed the champion.
  const tipped = a.tip ? driver.get(a.tip.driver) : undefined
  const off = tipped && a.tip ? Math.abs(tipped.position - a.tip.guess) : 99
  const champion = tipped?.position === 1 && a.tip!.guess <= 3  // backing the champion means expecting them near the front
  const saw = a.lifeKeep?.length ?? 0, judged = saw + (a.lifeSkip?.length ?? 0), seer = judged >= 5 && saw / judged >= 0.6
  scores.prophet = [clamp((off === 0 ? 0.65 : off === 1 ? 0.45 : champion ? 0.35 : 0) + (seer ? 0.35 : 0)), [off <= 1 && tipped ? `You guessed ${surname(tipped.name)} would finish ${ordinal(a.tip!.guess)}. They finished ${ordinal(tipped.position)}.` : '', champion ? 'You say you backed the champion for a top-three finish.' : '', seer ? `You saw ${saw} of ${judged} off-track moments coming.` : ''].filter(Boolean)]

  // People-first: the drivers you'd spend a day with are not just the ones you rank fastest.
  // Answering the off-track questions is not evidence on its own; everyone who finishes the quiz does that.
  const onPodium = new Set(a.driverPodium ?? [])
  const company = new Set(SLOTS.map(([key]) => a.slots?.[key]).filter((c): c is string => !!c))
  const beyond = [...company].filter(c => !onPodium.has(c)).length
  scores.heart = [beyond >= 2 ? clamp(0.25 + beyond * 0.15 + (judged >= 5 ? 0.1 : 0)) : 0, [
    beyond >= 2 ? `${beyond} of the drivers you’d spend a day with aren’t on your podium.` : '',
    beyond >= 2 && judged >= 5 ? `You weighed in on ${judged} off-track moments, too.` : '',
  ].filter(Boolean)]

  // A type is only claimed with evidence: a real score and at least one reason drawn from the answers.
  const ranked = FAN_TYPES.filter(([key]) => key !== 'mystery')
    .map(([key, title, line], order) => ({ key, title, line, score: Math.round(scores[key][0] * 100) / 100, reasons: scores[key][1], order }))
    .filter(t => t.score >= MIN_TYPE_SCORE && t.reasons.length > 0)
    .sort((x, y) => y.score - x.score || y.reasons.length - x.reasons.length || x.order - y.order)
    .map(({ key, title, line, score, reasons }) => ({ key, title, line, score, reasons }))
  if (ranked.length) return ranked
  const answered = [
    a.weekends !== undefined, (a.driverPodium?.length ?? 0) > 0, !!a.tip,
    (a.teamPodium?.length ?? 0) > 0, (a.racePodium?.length ?? 0) > 0,
    !!a.moment, !!a.shock, !!a.radio, judged > 0, !!a.social,
    Object.keys(a.grades ?? {}).length > 0, Object.keys(a.slots ?? {}).length > 0,
  ].filter(Boolean).length
  if (answered >= 4) return [{
    key: 'neutral', title: 'The Neutral', line: 'Your season doesn’t fit one box. There’s room for all of it.', score: MIN_TYPE_SCORE,
    reasons: ['Your answers mix several interests without one dominant pattern.'],
  }]
  const [key, title, line] = FAN_TYPES.find(t => t[0] === 'mystery')!
  return [{ key, title, line, score: 0, reasons: ['Not enough of your answers point one way yet.'] }]
}
/** A moment's stat is already told when every number in it appears in its sentence. */
const statInText = (stat: string, text: string) => { const nums = stat.match(/\d+/g); return !!nums && nums.every(n => new RegExp(`\\b${n}\\b`).test(text)) }

/** A literal receipt of quiz selections, independent of either inferred result. */
export function quizReceipt(a: Answers, p: FanProps): { id: string; title: string; items: string[] }[] {
  const name = (code: string) => p.drivers.find(d => d.code === code)?.name ?? code
  const race = (round: number) => p.raceNames[round] ?? `Round ${round}`
  const podium = (picks: string[] = []) => picks.map((pick, i) => `P${i + 1}: ${pick}`)
  const picked = a.shock && p.shortlists?.shocks?.find(s => s.id === a.shock!.id)
  const shock = a.shock && p.drivers.flatMap(d => d.shocks).find(s => s.id === a.shock!.id)
  const moment = a.moment && p.shortlists?.moments.find(m => m.id === a.moment)
  const radio = a.radio && p.shortlists?.radio.find(r => r.id === a.radio)
  const letdown = a.letdown && p.shortlists?.letdowns?.find(l => l.id === a.letdown)
  const photo = a.photo && p.shortlists?.photos?.find(l => l.id === a.photo)
  const life = (ids: string[] = [], verdict: string) => ids.map(id => `${verdict}: ${p.shortlists?.life.find(l => l.id === id)?.text ?? 'Selection no longer available'}`)
  const sessionLabels: Record<keyof Sessions, string> = { practice: 'Practice', qualifying: 'Qualifying', sprint: 'Sprints', race: 'Grands Prix' }
  const viewing = [
    ...(a.sessions ? [(Object.keys(sessionLabels) as (keyof Sessions)[]).filter(key => a.sessions?.[key]).map(key => sessionLabels[key]).join(', ') || 'No sessions selected'] : []),
    ...(a.weekends !== undefined ? [`${a.weekends} race weekends`] : []),
    ...(a.live !== undefined ? [a.live ? 'Mostly live' : 'Mostly catch-up'] : []),
  ]
  return [
    { id: 'weekend', title: 'Build your race weekend', items: viewing },
    { id: 'clock', title: 'Where do you watch from?', items: a.tz ? [a.tz] : [] },
    { id: 'drivers', title: 'Driver of the year', items: podium(a.driverPodium?.map(name)) },
    { id: 'tip', title: 'Before the season, who did you back?', items: a.tip ? [`${name(a.tip.driver)}: predicted ${ordinal(a.tip.guess)}`] : [] },
    { id: 'teams', title: 'Team of the year', items: podium(a.teamPodium) },
    { id: 'races', title: 'Race of the year', items: podium(a.racePodium?.map(race)) },
    { id: 'moment', title: 'Moment of the season', items: a.moment ? [moment ? `${race(moment.round)}: ${statInText(moment.stat, moment.text) ? moment.text : `${moment.stat}. ${moment.text}`}` : 'Selection no longer available'] : [] },
    { id: 'shock', title: 'The result you didn’t see coming', items: a.shock ? [picked ? `${picked.label}: ${picked.sub}` : shock ? `${name(shock.driver)} ${shock.outcome === 'win' ? 'wins' : 'on the podium'}: ${race(shock.round)}` : 'Selection no longer available'] : [] },
    { id: 'letdown', title: 'Biggest letdown of the season', items: a.letdown ? [letdown ? `${letdown.label}: ${letdown.sub}` : 'Selection no longer available'] : [] },
    { id: 'radio', title: 'Radio message of the year', items: a.radio ? [radio ? `“${radio.text}”${radio.speaker ? ` — ${radio.speaker}` : ''}` : 'Selection no longer available'] : [] },
    { id: 'photo', title: 'Photo of the year', items: a.photo ? [photo ? `${photo.label}: ${photo.sub}` : 'Selection no longer available'] : [] },
    { id: 'life', title: 'Off the track: did you see it coming?', items: [...life(a.lifeKeep, 'Saw it coming'), ...life(a.lifeSkip, 'No way')] },
    { id: 'social', title: 'Best social media team', items: a.social ? [a.social] : [] },
    { id: 'grades', title: 'Grade the teams', items: Object.entries(a.grades ?? {}).map(([team, grade]) => `${team}: ${grade}/10`) },
    { id: 'slots', title: 'Who would you take…', items: SLOTS.filter(([key]) => a.slots?.[key]).map(([key, label]) => `${label}: ${name(a.slots![key])}`) },
  ]
}

/** Below this, a type is a guess, not a reading. */
export const MIN_TYPE_SCORE = 0.25

// ------------------------------------------------------------------ Storage

const isCode = (s: unknown) => typeof s === 'string' && /^[A-Z]{3}$/.test(s)
const isText = (s: unknown, max = 60) => typeof s === 'string' && s.length > 0 && s.length <= max
const isId = (s: unknown) => typeof s === 'string' && /^[a-z0-9-]{1,40}$/.test(s)
/** Accept only the shapes the game produces, so the API never stores free text beyond short ids. */
export type KnownAnswers = { drivers: Set<string>; teams: Set<string>; rounds: Set<number>; moments: Set<string>; shocks: Set<string>; letdowns: Set<string>; photos: Set<string>; radio: Set<string>; life: Set<string> }
export function cleanAnswers(raw: unknown, known?: KnownAnswers): Answers | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const r = raw as Record<string, unknown>, out: Answers = {}
  const distinct = (v: unknown[]) => new Set(v).size === v.length
  const codes = (v: unknown, n: number) => Array.isArray(v) && v.length <= n && v.every(isCode) && distinct(v) && (!known || v.every(c => known.drivers.has(c as string))) ? v as string[] : undefined
  const team = (t: unknown) => isText(t, 40) && (!known || known.teams.has(t as string))
  const has = (set: keyof Omit<KnownAnswers, 'rounds'>, v: unknown) => !known || known[set].has(v as string)
  const int = (v: unknown, lo: number, hi: number) => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi ? v as number : undefined
  if (r.sessions && typeof r.sessions === 'object') {
    const s = r.sessions as Record<string, unknown>
    out.sessions = { practice: s.practice === true, qualifying: s.qualifying === true, sprint: s.sprint === true, race: s.race === true }
  }
  out.weekends = int(r.weekends, 0, 30)
  if (typeof r.live === 'boolean') out.live = r.live
  if (isText(r.tz, 64) && /^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)*$/.test(r.tz as string)) out.tz = r.tz as string
  out.driverPodium = codes(r.driverPodium, 3)
  const tip = r.tip as Record<string, unknown> | undefined
  if (tip && isCode(tip.driver) && has('drivers', tip.driver) && int(tip.guess, 1, 30)) out.tip = { driver: tip.driver as string, guess: tip.guess as number }
  if (Array.isArray(r.teamPodium) && r.teamPodium.length <= 3 && r.teamPodium.every(team) && distinct(r.teamPodium)) out.teamPodium = r.teamPodium as string[]
  if (Array.isArray(r.racePodium) && r.racePodium.length <= 3 && r.racePodium.every(x => int(x, 1, 30) && (!known || known.rounds.has(x as number))) && distinct(r.racePodium)) out.racePodium = r.racePodium as number[]
  if (isText(r.moment, 40) && has('moments', r.moment)) out.moment = r.moment as string
  const shock = r.shock as Record<string, unknown> | undefined
  if (shock && isText(shock.id, 20) && has('shocks', shock.id)) out.shock = int(shock.guess, 0, 100) !== undefined ? { id: shock.id as string, guess: shock.guess as number } : { id: shock.id as string }
  if (isId(r.letdown) && has('letdowns', r.letdown)) out.letdown = r.letdown as string
  if (isId(r.photo) && has('photos', r.photo)) out.photo = r.photo as string
  if (isId(r.radio) && has('radio', r.radio)) out.radio = r.radio as string
  if (Array.isArray(r.radioBracket) && r.radioBracket.length <= 7 && r.radioBracket.every(isId)) out.radioBracket = r.radioBracket as string[]
  const ids = (v: unknown) => Array.isArray(v) && v.length <= LIFE_DECK && v.every(x => isId(x) && has('life', x)) ? [...new Set(v as string[])] : undefined
  out.lifeKeep = ids(r.lifeKeep); out.lifeSkip = ids(r.lifeSkip)
  if (out.lifeKeep && out.lifeSkip) out.lifeSkip = out.lifeSkip.filter(x => !out.lifeKeep!.includes(x))
  if (team(r.social)) out.social = r.social as string
  if (r.luck && typeof r.luck === 'object') {
    const e = Object.entries(r.luck as Record<string, unknown>).filter(([k, v]) => isCode(k) && (v === 'lucky' || v === 'unlucky')).slice(0, 5)
    out.luck = Object.fromEntries(e) as Record<string, Luck>
  }
  if (r.grades && typeof r.grades === 'object') {
    const e = Object.entries(r.grades as Record<string, unknown>).filter(([k, v]) => team(k) && int(v, 1, 10) !== undefined).slice(0, 15)
    out.grades = Object.fromEntries(e) as Record<string, number>
  }
  if (RELATIONSHIPS.includes(r.relF1 as string)) out.relF1 = r.relF1 as string
  const rt = r.relTeam as Record<string, unknown> | undefined
  if (rt && team(rt.team) && RELATIONSHIPS.includes(rt.status as string)) out.relTeam = { team: rt.team as string, status: rt.status as string }
  if (r.slots && typeof r.slots === 'object') {
    const e = Object.entries(r.slots as Record<string, unknown>).filter(([k, v]) => SLOTS.some(([s]) => s === k) && isCode(v) && has('drivers', v))
    out.slots = Object.fromEntries(e) as Record<string, string>
  }
  out.duo = codes(r.duo, 2)
  for (const k of Object.keys(out) as (keyof Answers)[]) if (out[k] === undefined) delete out[k]
  return out
}

// ------------------------------------------------------------------ Fan results

export type FanResults = {
  total: number
  counts: Record<string, Record<string, number>>
  podiumCounts: Record<'drivers' | 'teams' | 'races', number>
  gradeCounts: Record<string, number>
  tables: { drivers: { id: string; points: number }[]; teams: { id: string; points: number }[]; races: { id: string; points: number }[] }
  grades: Record<string, number>
}
/** A separate sample for each single-choice question, never the submission total. */
export function fanQuestionReady(results: FanResults, question: string): boolean {
  return Object.values(results.counts[question] ?? {}).reduce((sum, n) => sum + n, 0) >= MIN_VOTES
}

/** A team's average becomes comparable only after ten fans graded that team. */
export function fanGradeAverages(results: FanResults): Record<string, number> {
  return Object.fromEntries(Object.entries(results.grades).filter(([team]) => (results.gradeCounts?.[team] ?? 0) >= MIN_VOTES))
}
/** Per-question counts from every answer set; the page shows shares only past MIN_VOTES. */
/** `typeOf` gives each answer set its fan type, so the results can say how common each type is. */
export function aggregate(sets: Answers[], typeOf?: (a: Answers) => string | undefined): FanResults {
  const counts: Record<string, Record<string, number>> = {}
  const add = (q: string, k: string | undefined) => { if (!k) return; (counts[q] ??= {})[k] = (counts[q][k] ?? 0) + 1 }
  const gradeSum: Record<string, [number, number]> = {}
  const podiumCounts = { drivers: 0, teams: 0, races: 0 }
  for (const a of sets) {
    if (a.driverPodium?.length) podiumCounts.drivers++
    if (a.teamPodium?.length) podiumCounts.teams++
    if (a.racePodium?.length) podiumCounts.races++
    add('driverP1', a.driverPodium?.[0]); add('moment', a.moment); add('social', a.social); add('relF1', a.relF1)
    if (a.relTeam) add('relTeam:' + a.relTeam.team, a.relTeam.status)
    add('radio', a.radio); add('shock', a.shock?.id); add('letdown', a.letdown); add('photo', a.photo)
    for (const id of a.lifeKeep ?? []) { add('lifeKeep', id); add('lifeSeen', id) }
    for (const id of a.lifeSkip ?? []) add('lifeSeen', id)
    for (const [slot, code] of Object.entries(a.slots ?? {})) add('slot:' + slot, code)
    if (a.duo?.length === 2) add('duo', [...a.duo].sort().join('|'))
    for (const [code, l] of Object.entries(a.luck ?? {})) add('luck:' + code, l)
    for (const [team, g] of Object.entries(a.grades ?? {})) { const s = gradeSum[team] ??= [0, 0]; s[0] += g; s[1]++ }
    if (a.driverPodium || a.teamPodium || a.racePodium) add('answered', 'podiums')
    add('teamP1', a.teamPodium?.[0]); add('raceP1', a.racePodium?.[0] === undefined ? undefined : String(a.racePodium[0]))
    add('weekends', a.weekends === undefined ? undefined : String(a.weekends))
    if (typeOf) { try { add('type', typeOf(a)) } catch { /* an answer set that can't be typed is simply not counted */ } }
  }
  return {
    total: sets.length, counts, podiumCounts,
    gradeCounts: Object.fromEntries(Object.entries(gradeSum).map(([team, [, n]]) => [team, n])),
    tables: {
      drivers: podiumTable(sets.map(a => a.driverPodium ?? [])), teams: podiumTable(sets.map(a => a.teamPodium ?? [])),
      races: podiumTable(sets.map(a => (a.racePodium ?? []).map(String))),
    },
    grades: Object.fromEntries(Object.entries(gradeSum).map(([t, [s, n]]) => [t, Math.round(s / n * 10) / 10])),
  }
}

// ------------------------------------------------------------------ You and the other fans

const total = (c: Record<string, number> = {}) => Object.values(c).reduce((x, y) => x + y, 0)

/** How common a fan type is, once at least MIN_VOTES fans have been typed. */
export function typeShare(results: FanResults, key: string): number | null {
  const c = results.counts.type
  return fanQuestionReady(results, 'type') ? Math.max(1, Math.round((c?.[key] ?? 0) / total(c) * 100)) : null
}

export type CrowdStat = { id: string; big: string; text: string; pct: number }

/** The Wrapped hook: where your answers sit among everyone else's, rarest first. Nothing shows below MIN_VOTES answers. */
export function crowdStats(a: Answers, results: FanResults, raceName: (r: number) => string): CrowdStat[] {
  const out: CrowdStat[] = []
  const pick = (id: string, q: string, key: string | undefined, label: string) => {
    if (key === undefined || !fanQuestionReady(results, q)) return
    const pct = Math.max(1, Math.round((results.counts[q]?.[key] ?? 0) / total(results.counts[q]) * 100))
    out.push(pct <= 20
      ? { id, big: `Only ${pct}%`, text: `of fans picked ${label} first.`, pct }
      : { id, big: `${pct}%`, text: `of fans picked ${label} first, too.`, pct })
  }
  if (a.weekends !== undefined && fanQuestionReady(results, 'weekends')) {
    const c = results.counts.weekends, n = total(c)
    const atLeast = Object.entries(c).filter(([w]) => Number(w) >= a.weekends!).reduce((x, [, k]) => x + k, 0)
    const top = Math.max(1, Math.round(atLeast / n * 100))
    // Only worth saying when it's rare: "top 50%" is just watching every race, like half the fans.
    if (top <= 25) out.push({ id: 'weekends', big: `Top ${top}%`, text: 'for race weekends watched.', pct: top })
  }
  pick('race', 'raceP1', a.racePodium?.[0] === undefined ? undefined : String(a.racePodium[0]), a.racePodium?.[0] === undefined ? '' : `the ${raceName(a.racePodium[0])}`)
  pick('team', 'teamP1', a.teamPodium?.[0], a.teamPodium?.[0] ?? '')
  return out.sort((x, y) => x.pct - y.pct)
}

// ------------------------------------------------------------------ Compare with a friend

/** What a challenge link carries: the type and the top picks. No id, nothing that can change or delete the sender's answers. */
export type FriendCard = { k: FanTypeKey; d?: string; t?: string; r?: number; w?: number; s?: string }
const toB64 = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromB64 = (b64: string) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))

export function encodeFriend(card: FriendCard): string {
  return toB64(JSON.stringify(Object.fromEntries(Object.entries(card).filter(([, v]) => v !== undefined))))
}

/** Reads a challenge link, keeping only values this season knows about. Anything else is dropped, not trusted. */
export function decodeFriend(code: string | null | undefined, known: { drivers: Set<string>; teams: Set<string>; rounds: Set<number> }): FriendCard | null {
  if (!code || code.length > 400) return null
  let raw: Record<string, unknown>
  try { raw = JSON.parse(fromB64(code)) } catch { return null }
  if (!raw || typeof raw !== 'object' || !FAN_TYPES.some(([key]) => key === raw.k)) return null
  const card: FriendCard = { k: raw.k as FanTypeKey }
  if (typeof raw.d === 'string' && known.drivers.has(raw.d)) card.d = raw.d
  if (typeof raw.t === 'string' && known.teams.has(raw.t)) card.t = raw.t
  if (typeof raw.r === 'number' && known.rounds.has(raw.r)) card.r = raw.r
  if (Number.isInteger(raw.w) && (raw.w as number) >= 0 && (raw.w as number) <= 30) card.w = raw.w as number
  if (typeof raw.s === 'string' && RELATIONSHIPS.includes(raw.s)) card.s = raw.s
  return card
}

export type FriendRow = { id: string; label: string; mine?: string; theirs?: string; same: boolean }

/** Side by side, plus one sentence: the first thing you agree on and the first thing you don't. */
export function compareFriend(me: FriendCard, them: FriendCard, label: { driver: (c: string) => string; race: (r: number) => string }) {
  const rows: FriendRow[] = [
    { id: 'driver', label: 'Driver of the year', mine: me.d && label.driver(me.d), theirs: them.d && label.driver(them.d), same: false },
    { id: 'team', label: 'Team of the year', mine: me.t, theirs: them.t, same: false },
    { id: 'race', label: 'Race of the year', mine: me.r === undefined ? undefined : label.race(me.r), theirs: them.r === undefined ? undefined : label.race(them.r), same: false },
    { id: 'weekends', label: 'Weekends watched', mine: me.w === undefined ? undefined : String(me.w), theirs: them.w === undefined ? undefined : String(them.w), same: false },
    { id: 'status', label: 'Grid status', mine: me.s, theirs: them.s, same: false },
  ].filter(r => r.mine !== undefined && r.theirs !== undefined).map(r => ({ ...r, same: r.mine === r.theirs }))
  const same = rows.filter(r => r.same), apart = rows.filter(r => !r.same)
  const noun: Record<string, string> = { driver: 'the driver', team: 'the team', race: 'the race', weekends: 'how much to watch', status: 'your grid status' }
  const agree = same[0] && (same[0].id === 'weekends' ? `You both watched ${same[0].mine} weekends.` : same[0].id === 'status' ? `You’re both ${same[0].mine}.` : `You both picked ${same[0].mine}.`)
  const line = !rows.length ? 'Not enough picks to compare yet.'
    : !apart.length ? 'Same picks across the board. Suspicious.'
    : !same.length ? 'You agree on nothing. Perfect.'
    : `${agree} You disagree on ${noun[apart[0].id]}.`
  return { rows, same: same.length, line }
}

// ------------------------------------------------------------------ The sign-off

/** The next season opener (2027 calendar: Bahrain, round 1, Sunday 14 March). */
export const NEXT_SEASON = { year: 2027, race: 'Bahrain Grand Prix', place: 'Bahrain', date: '2027-03-14' }

/** Whole days until a race day (UTC), never negative. */
export function daysUntil(date: string, now = new Date()) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  return Math.max(0, Math.round((Date.parse(date + 'T00:00:00Z') - today) / 86_400_000))
}

/** The poster's read on a fan: up to three playful sentences that connect their answers, like a friend sizing up their season. */
export function seasonRead(a: Answers, props: Pick<FanProps, 'drivers' | 'raceNames' | 'calendar'>, hours = 0): string[] {
  const driver = new Map(props.drivers.map(d => [d.code, d]))
  const top = driver.get(a.driverPodium?.[0] ?? ''), team = a.teamPodium?.[0]
  const S = (d: FanDriver) => surname(d.name)
  const out: string[] = []
  const tipped = a.tip ? driver.get(a.tip.driver) : undefined
  const calledIt = tipped && a.tip!.guess === tipped.position ? tipped : undefined
  const wayOff = tipped && Math.abs(a.tip!.guess - tipped.position) >= 5 ? tipped : undefined
  // The top pick and the tip are two answers about one driver: when they are the same driver, say them as one sentence, or they repeat or contradict.
  const sameDriver = !!top && tipped?.code === top.code && (!!calledIt || !!wayOff)
  const tail = (pos: number) => pos === 1 ? 'Glad you came round.' : pos <= 3 ? 'Close enough.' : 'That’s love, not maths.'
  if (sameDriver && calledIt && top!.position === 1) out.push(`${S(top!)} was your number one, and you called the title before a wheel turned. Show-off.`)
  else if (sameDriver && calledIt) out.push(`${S(top!)} topped your podium, but your pre-season tip had them ${ordinal(top!.position)}. The tip was right. Show-off.`)
  else if (sameDriver) out.push(`You tipped ${S(top!)} for ${ordinal(a.tip!.guess)}, then put them top of your podium. They finished ${ordinal(top!.position)}. ${tail(top!.position)}`)
  else if (top && team && top.team === team) out.push(`${S(top)} and ${team} at the top of both your podiums. Loyal, and we respect it.`)
  else if (top && top.position === 1) out.push(`${S(top)} was your number one, and the championship agreed.`)
  else if (top && top.position <= 3) out.push(`${S(top)} topped your podium and finished ${ordinal(top.position)} for real. Close enough.`)
  else if (top) out.push(`You put ${S(top)} on top. They finished ${ordinal(top.position)}. That’s love, not maths.`)
  if (calledIt && !sameDriver) out.push(`You called ${S(calledIt)} finishing ${ordinal(calledIt.position)} before a wheel turned. Show-off.`)
  else if (wayOff && !sameDriver) out.push(`You tipped ${S(wayOff)} for ${ordinal(a.tip!.guess)}. They finished ${ordinal(wayOff.position)}. We won’t bring it up again.`)
  const trip = driver.get(a.slots?.roadTrip ?? '')
  if (trip && top && trip.code === top.code) out.push(`${S(top)} is also your road-trip pick. Obsessed, clearly.`)
  else if (trip && top) out.push(`You rate ${S(top)} on track, but ${S(trip)} gets the road trip.`)
  else if (trip) out.push(`${S(trip)} gets your road-trip invite.`)
  if (hours >= 100) out.push(`About ${hours} hours of F1 this year. Basically a part-time job.`)
  else if (hours >= 40) out.push(`About ${hours} hours of F1 this year. Proper commitment.`)
  else if (hours > 0) out.push(`About ${hours} hours of F1 this year. Quality over quantity.`)
  const round = a.racePodium?.[0]
  const race = round !== undefined ? (props.raceNames[round] ?? props.calendar.find(c => c.round === round)?.name) : undefined
  if (race) out.push(`Also, you’re still not over the ${race.replace(/ Grand Prix$/, ' GP')}.`)
  return out.slice(0, 3)
}
