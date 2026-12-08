// Driver Wrapped: turns the computed season payload (etl/wrapped/build_wrapped.py)
// into the cards a driver's story shows. Pure, so every rule here is tested.

export type Claim = 'DATA' | 'MODEL' | 'EDITORIAL'

export type ShapePoint = { round: number; grid: number | null; finish: number | null; status: string; points: number | null }
export type ModelPoint = {
  round: number; predicted: number | null; expected_points: number | null; win: number | null; podium: number | null
  live: boolean; published: boolean; finish: number | null; status: string; points: number | null
}
export type HeadToHead = {
  shared: number; quali: [number, number]; race_both_classified: [number, number]; finished_ahead: [number, number]
  median_quali_gap_ms: number | null
}
export type Weekend = { round: number; grid: number | null; finish: number; status: string; expected: number; expected_source: 'model' | 'grid'; delta: number }
export type NumberOne = { metric: string; label: string; unit: string; rank: number; of: number; value: number; sample: number | null; tied: boolean }
export type Genre = { key: string; label: string; description: string; value: number | null; percentile: number }
export type WhatIf = {
  round: number; laps_completed: number; race_laps: number; position_when_out: number | null
  best_position_held: number | null; cause_confirmed: string | null
}

export type WrappedDriver = {
  code: string; slug: string; name: string; number: string | null; nationality: string | null
  team: string; teams: string[]; story: 'full' | 'super_sub'
  summary: {
    position: number; points: number; gp_points: number; sprint_points: number; starts: number; entries: number
    wins: number; podiums: number; poles: number; sprint_wins: number; classified: number; retired: number
    dns: number; dsq: number; fastest_laps: number; avg_quali: number | null; avg_finish_classified: number | null
  }
  counters: {
    laps: number; km: number; laps_led: number; time_in_p1_min: number; laps_in_top3: number
    sc_laps: number; sc_min: number; on_repeat: { position: number; times: number } | null
  }
  genre: Genre[]
  weekends: { high: Weekend | null; low: Weekend | null }
  garage: (HeadToHead & { teammate: string; team: string; points: [number, number] })[]
  rival: (HeadToHead & { driver: string; adjacent_laps: number; laps_ahead: [number, number]; points: [number, number]; championship: [number, number] }) | null
  model: { series: ModelPoint[]; biggest_beat: { round: number; outcome: 'win' | 'podium'; probability: number } | null; points_vs_expected: number | null; live_rounds: number[] }
  what_if: WhatIf[]
  number_one: NumberOne[]
  oddities: { text: string; kind: string; shared_by: number; rarity: number; event?: { round: number; grid: number; finish: number }; rounds?: number[] }[]
  shape: ShapePoint[]
  race_metrics?: { round: number; laps: number; top3_laps: number; laps_led: number; gain: number | null; quali_rank: number | null; finish_rank: number | null }[]
}

export type WrappedRound = {
  round: number; name: string; circuit: string; city: string; country: string; date: string
  laps: number; laps_raced: number; km_per_lap?: number; forecast: { version: string; live: boolean; published: boolean } | null
}

/** Only the computed fields needed by the interactive player, without review-queue candidates. */
export type WrappedStoryDriver = Pick<WrappedDriver,
  'code' | 'slug' | 'name' | 'number' | 'team' | 'teams' | 'summary' | 'counters' |
  'genre' | 'weekends' | 'garage' | 'rival' | 'model' | 'shape' | 'number_one' | 'oddities' | 'what_if' | 'race_metrics'>

export type ChampionshipTable = {
  title: string; label: Claim; unit: string; formula: string
  table: { driver: string; value: number; rank: number; sample: number | null }[]
}

export type WrappedSeason = {
  season: number
  rounds: WrappedRound[]
  standings: { driver: string; points: number; position: number }[]
  championships: Record<string, ChampionshipTable>
  grid_facts: { text: string; holds: boolean }[]
  checks: { computed_at: string; jolpica: string; jolpica_pending_rounds: number[] }
  /** Lap-level data for Fan Wrapped (etl/wrapped/fan.py); absent before formula version 4. */
  fan?: import('./fan-wrapped').FanSeasonData
}

export type Editorial = {
  status?: 'draft' | 'approved'
  title?: string; title_reason?: string
  number_one?: string; oddity?: string
  turning_point?: { round: number; line: string }
  causes?: Record<string, string>
  award?: string; award_reason?: string
}

export type Card = {
  id: string; act: 1 | 2 | 3; claim: Claim
  kicker: string; big: string; line: string; detail?: string
  receipt: string
  round?: number; grid?: number; finish?: number; metric?: string; rounds?: number[]
}

export const TEAM_COLORS: Record<string, string> = {
  Mercedes: '#27F4D2', Ferrari: '#E8002D', McLaren: '#FF8000', 'Red Bull Racing': '#3671C6',
  'Racing Bulls': '#6692FF', 'Aston Martin': '#229971', Alpine: '#FF87BC', Williams: '#64C4FF',
  'Haas F1 Team': '#B6BABD', Audi: '#F50537', Cadillac: '#C9A227',
}
export const teamColor = (team: string) => TEAM_COLORS[team] ?? '#888888'

export const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd'], v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}

/** A probability as people read it: never "0%" for something that happened. */
export function percent(p: number): string {
  if (p < 0.01) return 'under 1%'
  if (p > 0.99) return 'over 99%'
  return `${Math.round(p * 100)}%`
}

/** Short label for headlines: "Italian GP". */
export const raceName = (rounds: WrappedRound[], round: number) =>
  rounds.find(r => r.round === round)?.name.replace(/ Grand Prix$/, ' GP') ?? `Round ${round}`

export const plural = (n: number, word: string) => `${n.toLocaleString('en-GB', { maximumFractionDigits: 1 })} ${word}${n === 1 ? '' : 's'}`
/** For sentences: "the Italian Grand Prix". */
export const raceFull = (rounds: WrappedRound[], round: number) => {
  const name = rounds.find(r => r.round === round)?.name
  return name ? `the ${name}` : `round ${round}`
}

/** 735 minutes reads better as "12 h 15 min". */
export function duration(minutes: number) {
  if (minutes < 120) return `${Math.round(minutes)} minutes`
  const h = Math.floor(minutes / 60), m = Math.round(minutes % 60)
  return m ? `${h} h ${m} min` : `${h} hours`
}

/** Copy for a forecast depends on whether the site actually showed it before the race (spec §8). */
export function forecastVoice(point: Pick<ModelPoint, 'live' | 'published'>): string {
  if (point.live && point.published) return 'We gave you'
  if (point.live) return 'Before lights out, our model gave you'
  return 'A historical replay of our model gave you'
}

export function surname(name: string) {
  return name.split(' ').slice(-1)[0]
}

function fmt(value: number, unit: string) {
  if (unit === 'ms (median)' || unit === 'ms spread (median)') return `${Math.abs(Math.round(value))} ms`
  if (unit.startsWith('%')) return `${Math.round(value)}%`
  if (Number.isInteger(value)) return value.toLocaleString('en-GB')
  return value.toLocaleString('en-GB', { maximumFractionDigits: 1 })
}

/** Lead with the strongest rank; prefer an untied result within that rank. */
export function pickNumberOne(d: WrappedDriver, editorial?: Editorial): NumberOne | null {
  const list = [...d.number_one].sort((a, b) => a.rank - b.rank || Number(a.tied) - Number(b.tied))
  return list.find(n => n.metric === editorial?.number_one) ?? list[0] ?? null
}

const signed = (v: number, digits = 1) => `${v > 0 ? '+' : ''}${v.toLocaleString('en-GB', { maximumFractionDigits: digits })}`
const pct = (v: number) => `${Math.round(v)}%`
const seconds = (ms: number) => `${(Math.abs(ms) / 1000).toFixed(3)}s`
/** How a fan would say each ranked stat: the big number, then the words after it. */
const PLAIN: Record<string, (v: number) => [string, string]> = {
  sunday_merchant: v => [signed(v), 'places gained on a typical Sunday, from qualifying to the flag'],
  lap1_gain: v => [signed(v), 'places gained on the opening lap, on average'],
  points_from_outside_top10: v => [fmt(v, ''), 'points scored after starting outside the top 10'],
  best_recovery: v => [fmt(v, ''), 'places climbed in a single race'],
  positions_gained_total: v => [fmt(v, ''), 'places gained from the grid to the flag, all season'],
  quali_gap_teammate_ms: v => [seconds(v), v <= 0 ? 'quicker than your teammate in a typical qualifying' : 'off your teammate in a typical qualifying'],
  q3_rate: v => [pct(v), 'of qualifying sessions ending in Q3'],
  classified_rate: v => [pct(v), 'of races taken to the chequered flag'],
  longest_points_streak: v => [fmt(v, ''), 'points finishes in a row'],
  longest_classified_streak: v => [fmt(v, ''), 'races in a row to the chequered flag'],
  laps_led: v => [fmt(v, ''), 'laps in the lead'],
  time_in_p1_min: v => [duration(v), 'spent leading races'],
  laps_in_top3: v => [fmt(v, ''), 'laps in the top three'],
  km: v => [`${fmt(v, '')} km`, 'raced'],
  metronome_ms: v => [seconds(v), 'between your laps in a typical stint. Steady as a metronome'],
  model_breaker: v => [signed(v, 0), 'more points than our model expected'],
  beat_predicted_position: v => [signed(v), 'places better than we predicted, on average'],
  sprint_points: v => [fmt(v, ''), 'sprint points'],
  points_per_start: v => [fmt(v, ''), 'points per Grand Prix'],
  garage_quali_pct: v => [pct(v), 'of qualifyings ahead of your teammate'],
  garage_race_pct: v => [pct(v), 'of races finished ahead of your teammate'],
  fastest_laps: v => [fmt(v, ''), 'fastest laps'],
  sc_laps: v => [fmt(v, ''), 'laps behind the Safety Car'],
  wins: v => [fmt(v, ''), 'Grand Prix wins'], poles: v => [fmt(v, ''), 'pole positions'], podiums: v => [fmt(v, ''), 'podiums'],
}
export function plainStat(n: Pick<NumberOne, 'metric' | 'value' | 'label' | 'unit'>): [string, string] {
  return PLAIN[n.metric]?.(n.value) ?? [fmt(n.value, n.unit), n.label]
}

/** Oddities read as trivia, not blame: retirement and penalty counts stay in the receipts. */
const NEGATIVE = /retirements|penalties/i
export function plainOddity(text: string) {
  return text.replace(/classified finishes/g, 'races finished').replace(/every time they were classified/g, 'every time they finished')
}

/** Resolve a templated race oddity against results, for any grid slot. */
export function oddityEvent(d: Pick<WrappedDriver,'shape'>, text: string) {
  const ceiling = /^Won a Grand Prix/.test(text) ? 1 : /^Reached the podium/.test(text) ? 3 : null
  if (ceiling===null) return undefined
  const p=d.shape.filter(p=>p.grid && p.finish && p.finish<=ceiling && ['Finished','Lapped'].includes(p.status)).sort((a,b)=>b.grid!-a.grid! || a.round-b.round)[0]
  return p ? {round:p.round,grid:p.grid!,finish:p.finish!} : undefined
}

const finished = (p: ShapePoint) => ['Finished', 'Lapped'].includes(p.status)
/** Races an oddity is about, so no other chapter retells them. */
export function oddityRounds(d: Pick<WrappedDriver, 'shape'>, text: string, event?: { round: number }) {
  if (event) return [event.round]
  if (/exactly where they started/i.test(text)) return d.shape.filter(p => finished(p) && p.grid === p.finish).map(p => p.round)
  return []
}

/** A comeback win leads the weekend story; otherwise keep the measured overperformance. */
export function pickStandoutWeekend(d: Pick<WrappedDriver, 'shape' | 'weekends' | 'model'>, excluded: readonly number[] = []): Weekend | null {
  const open = (round: number) => !excluded.includes(round)
  const win = d.shape.filter(p => p.finish === 1 && p.grid !== null && p.grid > 1 && open(p.round) && finished(p))
    .sort((a,b) => b.grid! - a.grid! || a.round - b.round)[0]
  if (win) return { round: win.round, grid: win.grid, finish: 1, status: win.status, expected: win.grid!, expected_source: 'grid', delta: win.grid! - 1 }
  if (d.weekends.high && open(d.weekends.high.round) && d.weekends.high.delta > 0) return d.weekends.high
  return d.shape.filter(p => open(p.round) && p.grid && p.finish && finished(p)).map(p => ({
    round: p.round, grid: p.grid, finish: p.finish!, status: p.status, expected: p.grid!, expected_source: 'grid' as const, delta: p.grid! - p.finish!,
  })).sort((a,b)=>b.delta-a.delta || a.finish-b.finish)[0] ?? null
}

/**
 * The champion, once the title can no longer change hands: the leader's margin beats every point still on offer
 * (25 a Grand Prix, 8 a sprint). `calendar` lists every round of the season; without it the season counts as complete.
 */
export function titleDecided(season: WrappedSeason, calendar?: { round: number; sprint: boolean }[]): string | null {
  const [first, second] = season.standings
  if (!first) return null
  const done = new Set(season.rounds.map(r => r.round))
  const left = (calendar ?? []).filter(c => !done.has(c.round)).reduce((n, c) => n + 25 + (c.sprint ? 8 : 0), 0)
  return !second || first.points - second.points > left ? first.driver : null
}

export function buildCards(d: WrappedDriver, season: WrappedSeason, names: Record<string, string>, editorial: Editorial = {}, opts: { champion?: string | null } = {}): Card[] {
  const cards: Card[] = []
  const rounds = season.rounds
  const s = d.summary
  const who = (code: string) => names[code] ? surname(names[code]) : code
  const full = d.story === 'full'
  const teams = d.teams.join(' and ')
  const gps = (n: number) => `${n} ${n === 1 ? 'Grand Prix' : 'Grands Prix'}`

  const top = full ? pickNumberOne(d, editorial) : null
  const beat = d.model.biggest_beat
  // Every race gets told once: the model's miss first, then the oddity, then the standout Sunday.
  const used = new Set<number>(beat ? [beat.round] : [])
  const hook = top && top.rank <= 3 ? top : null
  const sameTheme = (text: string) => hook?.metric === 'sc_laps' && /Safety Car/.test(text)
  const oddities = d.oddities.filter(o => (!NEGATIVE.test(o.text) && !sameTheme(o.text)) || o.text === editorial.oddity)
    .map(o => { const event = o.event ?? oddityEvent(d, o.text); return { ...o, event, rounds: oddityRounds(d, o.text, event) } })
  const oddity = full ? oddities.find(o => o.text === editorial.oddity) ?? oddities.find(o => !o.rounds.some(r => used.has(r))) : undefined
  oddity?.rounds.forEach(r => used.add(r))

  const champ = opts.champion === d.code
  cards.push(editorial.title
    ? { id: 'title', act: 1, claim: 'EDITORIAL', kicker: champ ? '2026 World Champion' : 'Your 2026, in one line', big: editorial.title,
        line: editorial.title_reason ?? `${d.name}'s season, beyond the standings.`, receipt: editorial.title_reason ?? 'Written by the F1 Bulletin desk.' }
    : { id: 'title', act: 1, claim: 'DATA', kicker: champ ? `2026 World Champion / ${d.teams.join(' / ')}` : `2026 / ${d.teams.join(' / ')}`, big: d.name,
        line: champ ? `World Champion. ${gps(s.starts)} with ${teams}, and these are the moments that won it.`
          : full ? `${gps(s.starts)} with ${teams}. These are the moments that made your season.`
          : `${gps(s.starts)} with ${teams}. A short stint, still worth a look back.`,
        receipt: `Every chapter is built from official 2026 results and timing data. Grand Prix and sprint results come from the FIA classification.${champ ? ' The title was settled once the points lead was bigger than all the points left to race for.' : ''}` })

  if (hook) {
    const [big, line] = plainStat(hook)
    cards.push({
      id: 'number-one', act: 1, claim: hook.metric.startsWith('model') || hook.metric === 'beat_predicted_position' ? 'MODEL' : 'DATA',
      kicker: hook.rank === 1 ? (hook.tied ? 'Joint #1 on the grid' : '#1 on the grid') : `${ordinal(hook.rank)} on the whole grid`,
      big, line, detail: hook.unit, metric: hook.metric,
      receipt: `${hook.label[0].toUpperCase()}${hook.label.slice(1)}: ${fmt(hook.value, hook.unit)} (${hook.unit}). Ranked against the ${hook.of} drivers with enough races for this measure${hook.sample ? `; ${who(d.code)}'s sample is ${hook.sample}` : ''}.${hook.tied ? ' Shared with another driver.' : ''}`,
    })
  }

  if (oddity) cards.push({
    id: 'oddity', act: 1, claim: 'DATA', kicker: 'The stat nobody noticed', big: '', line: plainOddity(oddity.text),
    round: oddity.event?.round, grid: oddity.event?.grid, finish: oddity.event?.finish, rounds: oddity.rounds,
    receipt: oddity.shared_by > 1 ? `True of ${oddity.shared_by} drivers this season.` : 'True of no other driver this season.',
  })

  // Act 2 — story
  const c = d.counters
  cards.push({
    id: 'numbers', act: 2, claim: 'DATA', kicker: 'Your season in numbers', big: `P${s.position}`,
    line: `${plural(s.points, 'point')} · ${fmt(c.km, '')} km raced`,
    receipt: 'Points include sprints. Distance = Grand Prix laps completed × circuit length. Time leading adds up lap times on laps completed in P1. Safety Car time adds up laps under a Safety Car or Virtual Safety Car. Every other count is in the full tally below.',
  })

  const repeatedGenre:Record<string,string>={sunday_merchant:'sunday_merchant',lap1_gain:'launcher',metronome_ms:'metronome'}
  const genre = full ? d.genre.find(g=>g.key!==repeatedGenre[hook?.metric??'']) : undefined
  if (genre) cards.push({
    id: 'genre', act: 2, claim: 'DATA', kicker: 'Your driving style', big: genre.label, metric: genre.key,
    line: genreLine(genre, d.counters),
    detail: d.genre.filter(g => g.key !== genre.key).slice(0, 2).map(g => g.label).join(' · ') || undefined,
    receipt: `Each style is ranked across the full-time grid; this is where ${who(d.code)} ranked highest (top ${Math.max(1, Math.round((1 - genre.percentile) * 100))}%). Saturday vs Sunday compares qualifying and finishing order among the cars that finished, so a retirement ahead does not count as a place gained.`,
  })

  const high = pickStandoutWeekend(d, [...used])
  if (high && high.delta > 0) {
    used.add(high.round)
    cards.push({
      id: 'high', act: 2, claim: high.expected_source === 'model' ? 'MODEL' : 'DATA', kicker: 'Your best Sunday',
      big: raceName(rounds, high.round), round: high.round, grid: high.grid ?? undefined, finish: high.finish,
      line: high.expected_source === 'grid' ? `Started ${ordinal(high.expected)}. Finished ${ordinal(high.finish)}.` : `We had you ${ordinal(high.expected)}. You finished ${ordinal(high.finish)}.`,
      receipt: high.expected_source === 'grid' && high.finish === 1 ? 'The Grand Prix win from furthest back on the grid. Places gained from grid to flag are not an overtake count.' : `The biggest gap between ${high.expected_source === 'model' ? "our model's predicted finish" : 'starting grid slot'} and the result, among races not told elsewhere in this story.`,
    })
  }
  if (editorial.turning_point) cards.push({
    id: 'turning-point', act: 2, claim: 'EDITORIAL', kicker: 'The turning point', big: raceName(rounds, editorial.turning_point.round),
    line: editorial.turning_point.line, receipt: 'Chosen by the F1 Bulletin desk.',
  })

  const mate = [...d.garage].sort((a, b) => b.shared - a.shared)[0]
  if (mate && mate.shared >= 3) cards.push({
    id: 'garage', act: 2, claim: 'DATA', kicker: `You vs ${who(mate.teammate)}`,
    big: `${mate.quali[0]}–${mate.quali[1]}`, line: 'in qualifying',
    detail: `Races ${mate.race_both_classified[0]}–${mate.race_both_classified[1]} when both finished · points ${fmt(mate.points[0], '')}–${fmt(mate.points[1], '')}`,
    receipt: `Only the ${mate.shared} races where both drivers started for ${mate.team} count. The race score only counts races both finished.`,
  })

  const rival = d.rival
  if (full && rival) cards.push({
    id: 'rival', act: 2, claim: 'DATA', kicker: `Your rival: ${who(rival.driver)}`, big: `${rival.adjacent_laps} laps`,
    line: 'running right next to each other in the order.',
    detail: `Finished ahead ${rival.finished_ahead[0]}–${rival.finished_ahead[1]} · out-qualified ${rival.quali[0]}–${rival.quali[1]}`,
    receipt: `Rival = the driver from another team who ran one place ahead of or behind ${who(d.code)} on the most laps. Next to each other in the running order does not always mean wheel to wheel. ${rival.shared} shared starts; laps ahead ${rival.laps_ahead.join('–')}.`,
  })

  if (beat) {
    const point = d.model.series.find(p => p.round === beat.round)!
    cards.push({
      id: 'model', act: 2, claim: 'MODEL', kicker: 'You proved us wrong',
      big: percent(beat.probability), round: beat.round,
      line: `${forecastVoice(point)} a ${beat.outcome} chance of ${percent(beat.probability)} in ${raceFull(rounds, beat.round)}. ${point.finish === 1 ? 'You won.' : `You finished ${ordinal(point.finish!)}.`}${point.live && point.published ? ' Our bad.' : ''}`,
      detail: d.model.points_vs_expected !== null && Math.abs(d.model.points_vs_expected) >= 1 ? `${Math.round(Math.abs(d.model.points_vs_expected))} points ${d.model.points_vs_expected >= 0 ? 'more' : 'fewer'} than we expected over the season.` : undefined,
      receipt: 'One stored model output per round. Published pre-race forecasts are used where available; other rounds use historical replays, and only where the replay saw the real starting grid. A replay is not a forecast issued before that race.',
    })
  }

  const whatIf = full ? d.what_if.find(w => (w.position_when_out ?? 99) <= 10 && !used.has(w.round)) : undefined
  if (whatIf) {
    const cause = editorial.causes?.[String(whatIf.round)] ?? whatIf.cause_confirmed
    cards.push({
      id: 'what-if', act: 2, claim: cause ? 'EDITORIAL' : 'DATA', round: whatIf.round, kicker: 'The one that got away', big: ordinal(whatIf.position_when_out!),
      line: `on lap ${whatIf.laps_completed} of ${whatIf.race_laps} in ${raceFull(rounds, whatIf.round)}. Then ${cause ?? 'out of the race'}.`,
      receipt: cause ? 'Cause confirmed by the F1 Bulletin desk from team and FIA statements.' : 'Position at the end of the last lap completed. We name a cause only once it is confirmed.',
    })
  }

  // Act 3 — payoff
  const best = d.shape.filter(p => finished(p) && p.finish).sort((a, b) => a.finish! - b.finish! || a.round - b.round)[0]
  cards.push({
    id: 'poster', act: 3, claim: editorial.award ? 'EDITORIAL' : 'DATA', kicker: editorial.award ? 'Your award' : 'Your season in one shape',
    big: editorial.award ?? (hook ? `${hook.rank === 1 ? '#1' : ordinal(hook.rank)} on the grid: ${plainStat(hook).join(' ')}` : genre?.label ?? (best ? `Best finish: ${ordinal(best.finish!)}` : `${gps(s.starts)}`)),
    line: editorial.award_reason ?? [gps(s.starts), s.points ? plural(s.points, 'point') : null, `${fmt(c.km, '')} km`].filter(Boolean).join(', ') + '.',
    receipt: 'The line traces every Grand Prix finish; gaps are races not finished.',
  })
  return cards
}

/** One plain sentence per driving style, with its number said once. */
export function genreLine(g: Genre, c: Pick<WrappedDriver['counters'], 'laps' | 'laps_in_top3'>) {
  if (g.key === 'front_runner' && c.laps) return `${Math.round(c.laps_in_top3 / c.laps * 100)}% of your racing laps were spent in the top three.`
  if (g.key === 'sunday_merchant' && g.value !== null && g.value > 0) return `You finished higher than you qualified: ${signed(g.value)} places on a typical Sunday.`
  if (g.key === 'saturday_specialist') return 'Qualifying was your weapon. You tended to start higher than you finished.'
  if (g.key === 'launcher' && g.value !== null && g.value > 0) return `Lights out and you were moving: ${signed(g.value)} places on the opening lap, on average.`
  if (g.key === 'metronome') return 'Lap after lap, almost the same time. One of the steadiest drivers on the grid.'
  return g.description + '.'
}

/** The driver-index teaser: the most distinctive chapter, never the generic opening line. */
export function teaser(cards: Card[]): { big: string; hook: string } {
  const one = cards.find(c => c.id === 'number-one'), odd = cards.find(c => c.id === 'oddity'), high = cards.find(c => c.id === 'high')
  if (one) return { big: one.big, hook: `${one.big} ${one.line}` }
  return { big: cards[0].big, hook: odd?.line ?? (high ? `${high.big}: ${high.line}` : cards[0].line) }
}

/** The season line for the poster: null where the race wasn't finished. */
export function shapeLine(shape: ShapePoint[]) {
  return shape.map(p => ({ round: p.round, finish: ['Finished', 'Lapped'].includes(p.status) ? p.finish : null }))
}

const CIRCUIT_KEYS: [RegExp, string][] = [
  [/albert/i, 'ALBERT PARK'], [/shanghai/i, 'SHANGHAI INTERNATIONAL'], [/suzuka/i, 'SUZUKA INTERNATIONAL RACING COURSE'],
  [/miami/i, 'MIAMI INTERNATIONAL AUTODROME'], [/villeneuve/i, 'CIRCUIT GILLES-VILLENEUVE'], [/monaco/i, 'CIRCUIT DE MONACO'],
  [/barcelona/i, 'CIRCUIT DE BARCELONA-CATALUNYA'], [/red bull ring/i, 'RED BULL RING'], [/silverstone/i, 'SILVERSTONE'],
  [/spa/i, 'CIRCUIT DE SPA-FRANCORCHAMPS'], [/hungaroring/i, 'HUNGARORING'], [/zandvoort/i, 'CIRCUIT ZANDVOORT'],
  [/monza/i, 'AUTODROMO NAZIONALE MONZA'], [/madrid/i, 'CIRCUITO DE MADRING'], [/baku/i, 'BAKU CITY'],
  [/marina bay/i, 'MARINA BAY STREET'], [/americas/i, 'CIRCUIT OF THE AMERICAS'], [/rodriguez/i, 'AUTÓDROMO HERMANOS RODRÍGUEZ'],
  [/pace|interlagos/i, 'AUTÓDROMO JOSÉ CARLOS PACE - INTERLAGOS'], [/las vegas/i, 'LAS VEGAS STREET'],
  [/lusail|losail/i, 'LOSAIL INTERNATIONAL'], [/yas/i, 'YAS MARINA'],
]
/** Outline name in components/circuit_paths.ts, or null when we have none (e.g. Sepang). */
export function circuitOutlineName(circuit: string): string | null {
  return CIRCUIT_KEYS.find(([re]) => re.test(circuit))?.[1] ?? null
}
