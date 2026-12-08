import { surname, type WrappedDriver, type WrappedSeason } from './wrapped'
import { pictureOf, type LinkPreview, type PickedShock, type RaceMoment } from './fan-wrapped'

/** One driver in a season card: enough to name them and colour them. */
export type SeasonDriver = { code: string; slug: string; name: string; team: string }
export type SeasonLeader = { label: string; value: number; unit: string; drivers: SeasonDriver[] }
export type SeasonRace = { round: number; name: string; circuit: string; winner: SeasonDriver | null; pole: SeasonDriver | null; passes: number | null }
/** A moments card: one race, or a run of races told together (the champion's year). */
export type SeasonMoment = { id: string; round: number; kicker: string; big: string; line: string; image?: string; rows?: { round: number; stat: string; text: string }[]; passes: number | null; leadChanges: number | null }
export type SeasonStory = {
  season: number
  champion: SeasonDriver & { points: number; wins: number; podiums: number; poles: number; margin: number; runnerUp: SeasonDriver & { points: number } }
  podium: (SeasonDriver & { points: number })[]
  teams: { team: string; points: number; position: number }[]
  numbers: { races: number; laps: number; km: number; hours: number; winners: number; poleSitters: number; safetyCarLaps: number; leadChanges: number; passes: number | null }
  leaders: SeasonLeader[]
  /** Grand Prix points added up round by round (the per-round data has no sprint points). */
  titleRace: { drivers: SeasonDriver[]; totals: Record<string, number[]>; leader: string[] }
  races: SeasonRace[]
  moments: SeasonMoment[]
  surprise: (PickedShock & { picture?: string }) | null
  letdowns: (PickedShock & { picture?: string })[]
  unofficial: { title: string; driver: SeasonDriver }[]
}

// Hand-picked from the approved race moments and the season's surprises and letdowns.
// The champion's year is one card; then two more races and the finale.
const CHAMPION_ARC = ['m02', 'm13', 'm19']
const MOMENTS = ['m07', 'm21', 'm23']
const SURPRISE = 's-pia-winless'
const LETDOWNS = ['l-aston', 'l-cadillac', 'l-mclaren']
const UNOFFICIAL = ['sunday_merchant', 'first_lap_menace', 'damage_limitation', 'chaos_magnet', 'model_breaker']
const CLASSIFIED = ['Finished', 'Lapped']

const person = (d: WrappedDriver): SeasonDriver => ({ code: d.code, slug: d.slug, name: d.name, team: d.team })

/** The whole 2026 season as story data: built on the server from the Wrapped tables and the approved shortlists. */
export function buildSeasonStory(season: WrappedSeason, drivers: WrappedDriver[], lists: { moments?: RaceMoment[]; shocks?: PickedShock[]; letdowns?: PickedShock[]; previews?: Record<string, LinkPreview> } = {}, passes: Record<number, number> = {}): SeasonStory | null {
  const byCode = new Map(drivers.map(d => [d.code, d]))
  const standings = [...season.standings].sort((a, b) => a.position - b.position)
  const [first, second] = standings
  const champ = first && byCode.get(first.driver), runner = second && byCode.get(second.driver)
  if (!champ || !runner) return null
  const rounds = [...season.rounds].sort((a, b) => a.round - b.round)

  const races: SeasonRace[] = rounds.map(r => {
    const winner = drivers.find(d => d.shape.some(p => p.round === r.round && p.finish === 1 && CLASSIFIED.includes(p.status)))
    const pole = drivers.find(d => d.shape.some(p => p.round === r.round && p.grid === 1))
    return { round: r.round, name: r.name, circuit: r.circuit, winner: winner ? person(winner) : null, pole: pole ? person(pole) : null, passes: passes[r.round] ?? null }
  })

  const fanRaces = Object.values(season.fan?.races ?? {})
  const numbers = {
    races: rounds.length,
    laps: rounds.reduce((n, r) => n + r.laps_raced, 0),
    km: Math.round(rounds.reduce((n, r) => n + r.laps_raced * (r.km_per_lap ?? 0), 0)),
    hours: Math.round(fanRaces.reduce((n, r) => n + (r.minutes ?? 0), 0) / 60),
    winners: new Set(races.map(r => r.winner?.code).filter(Boolean)).size,
    poleSitters: drivers.filter(d => d.summary.poles > 0).length,
    safetyCarLaps: fanRaces.reduce((n, r) => n + r.safety_car_laps.length, 0),
    leadChanges: fanRaces.reduce((n, r) => n + r.lead_changes.length, 0),
    passes: races.every(r => r.passes !== null) ? races.reduce((n, r) => n + (r.passes ?? 0), 0) : null,
  }

  // Each record goes to everyone who shares the top value; nobody holds a record of zero.
  const lead = (label: string, unit: string, value: (d: WrappedDriver) => number): SeasonLeader => {
    const best = Math.max(0, ...drivers.map(value))
    return { label, unit, value: best, drivers: best > 0 ? drivers.filter(d => value(d) === best).map(person) : [] }
  }
  const leaders = [
    lead('Most wins', 'wins', d => d.summary.wins),
    lead('Most podiums', 'podiums', d => d.summary.podiums),
    lead('Most poles', 'poles', d => d.summary.poles),
    lead('Most laps led', 'laps', d => d.counters.laps_led),
    lead('Most fastest laps', 'fastest laps', d => d.summary.fastest_laps),
    lead('Most sprint wins', 'sprint wins', d => d.summary.sprint_wins),
  ].filter(l => l.drivers.length)

  // Running Grand Prix points for every driver, then who led after each round.
  const totals: Record<string, number[]> = {}
  for (const d of drivers) {
    let sum = 0
    totals[d.code] = rounds.map(r => (sum += d.shape.find(p => p.round === r.round)?.points ?? 0))
  }
  const leader = rounds.map((_, i) => drivers.reduce((best, d) => totals[d.code][i] > totals[best.code][i] ? d : best, drivers[0]).code)
  const contenders = standings.slice(0, 4).map(s => byCode.get(s.driver)).filter((d): d is WrappedDriver => !!d)

  const pick = <T extends { id: string }>(items: T[] | undefined, ids: string[]) => ids.map(id => items?.find(i => i.id === id)).filter((i): i is T => !!i)
  const unofficial = UNOFFICIAL.flatMap(key => {
    const c = season.championships[key], d = c && byCode.get(c.table[0]?.driver)
    return c && d ? [{ title: c.title, driver: person(d) }] : []
  })

  return {
    season: season.season,
    champion: { ...person(champ), points: first.points, wins: champ.summary.wins, podiums: champ.summary.podiums, poles: champ.summary.poles, margin: first.points - second.points, runnerUp: { ...person(runner), points: second.points } },
    podium: standings.slice(0, 3).flatMap(s => { const d = byCode.get(s.driver); return d ? [{ ...person(d), points: s.points }] : [] }),
    teams: [...(season.fan?.team_standings ?? [])].sort((a, b) => a.position - b.position),
    numbers, leaders, races,
    titleRace: { drivers: contenders.map(person), totals: Object.fromEntries(contenders.map(d => [d.code, totals[d.code]])), leader },
    moments: seasonMoments(lists.moments ?? [], lists.previews, races, season, surname(champ.name)),
    surprise: pick(lists.shocks, [SURPRISE]).map(x => ({ ...x, picture: pictureOf(x, lists.previews) }))[0] ?? null,
    letdowns: pick(lists.letdowns, LETDOWNS).map(x => ({ ...x, picture: pictureOf(x, lists.previews) })),
    unofficial,
  }
}

/** On-track passes in one race, from each lap's running order: a driver who was behind another and is now ahead,
 *  with neither of them in the pits on either lap. An estimate: it can't see passes undone within the same lap. */
export function countPasses(laps: { lap: number; driver: string; position: number; pit: boolean }[]): number {
  const byLap = new Map<number, Map<string, { position: number; pit: boolean }>>()
  for (const l of laps) {
    if (!byLap.has(l.lap)) byLap.set(l.lap, new Map())
    byLap.get(l.lap)!.set(l.driver, l)
  }
  let n = 0
  for (const [lap, now] of byLap) {
    const before = byLap.get(lap - 1)
    if (lap < 2 || !before) continue
    const clean = [...now.keys()].filter(d => before.has(d) && !now.get(d)!.pit && !before.get(d)!.pit)
    for (const a of clean) for (const b of clean)
      if (a !== b && before.get(a)!.position > before.get(b)!.position && now.get(a)!.position < now.get(b)!.position) n++
  }
  return n
}

function seasonMoments(all: RaceMoment[], previews: Record<string, LinkPreview> | undefined, races: SeasonRace[], season: WrappedSeason, champion: string): SeasonMoment[] {
  const get = (id: string) => all.find(m => m.id === id)
  const race = (r: number) => races.find(x => x.round === r)
  const leads = (r: number) => season.fan?.races[r]?.lead_changes.length ?? null
  const short = (r: number) => race(r)?.name.replace(/ Grand Prix$/, ' GP') ?? `Round ${r}`
  const out: SeasonMoment[] = []
  const arc = CHAMPION_ARC.map(get).filter((m): m is RaceMoment => !!m)
  if (arc.length === CHAMPION_ARC.length) {
    const last = arc[arc.length - 1]
    out.push({ id: 'champion-arc', round: last.round, kicker: `${champion}’s year`, big: 'First win to champion', line: `Three races that made ${champion}’s season.`,
      image: pictureOf(last, previews), rows: arc.map(m => ({ round: m.round, stat: m.stat, text: m.text })), passes: null, leadChanges: null })
  }
  const most = Math.max(0, ...races.map(r => r.passes ?? 0))
  for (const m of MOMENTS.map(get).filter((m): m is RaceMoment => !!m)) {
    const p = race(m.round)?.passes ?? null, finale = m.round === Math.max(...races.map(r => r.round))
    out.push(finale && p !== null
      ? { id: m.id, round: m.round, kicker: `The finale · ${short(m.round)}`, big: `${p} overtakes`, line: m.text, image: pictureOf(m, previews), passes: p, leadChanges: leads(m.round) }
      : { id: m.id, round: m.round, kicker: `Moment of the season · ${short(m.round)}`, big: p !== null && p === most ? `${p} overtakes` : m.stat,
        line: p !== null && p === most ? `The most of any race this year. ${m.text}` : m.text, image: pictureOf(m, previews), passes: p, leadChanges: leads(m.round) })
  }
  return out
}

/** "Antonelli" for one record holder, "Russell and Norris" for two, "3 drivers" for more. */
export function holders(drivers: SeasonDriver[]) {
  if (drivers.length > 2) return `${drivers.length} drivers`
  return drivers.map(d => surname(d.name)).join(' and ')
}

/** How many rounds the leader of the final standings also led the running Grand Prix points. */
export function roundsLed(story: SeasonStory) {
  return story.titleRace.leader.filter(c => c === story.champion.code).length
}

/** The records card: if one driver holds most of them outright, lead with that count; otherwise with the first record. */
export function recordsSummary(story: SeasonStory): { big: string; small: string; line: string } {
  const counts = new Map<string, number>()
  for (const l of story.leaders) if (l.drivers.length === 1) counts.set(l.drivers[0].code, (counts.get(l.drivers[0].code) ?? 0) + 1)
  const [code, n] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? []
  const d = story.leaders.flatMap(l => l.drivers).find(x => x.code === code)
  const first = story.leaders[0]
  if (!d || !n || n < 3) return { big: first ? holders(first.drivers) : '', small: first ? `${first.value} ${first.unit}` : '', line: 'The records went round the grid.' }
  const others = story.leaders.filter(l => !(l.drivers.length === 1 && l.drivers[0].code === code))
  return {
    big: `${n} of ${story.leaders.length}`, small: `records for ${surname(d.name)}`,
    line: others.length ? others.map(l => `${l.label} went to ${holders(l.drivers)} (${l.value}).`).join(' ') : 'A clean sweep.',
  }
}
