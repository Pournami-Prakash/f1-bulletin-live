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
  oddities: { text: string; kind: string; shared_by: number; rarity: number }[]
  shape: ShapePoint[]
}

export type WrappedRound = {
  round: number; name: string; circuit: string; city: string; country: string; date: string
  laps: number; laps_raced: number; forecast: { version: string; live: boolean; published: boolean } | null
}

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
  return 'Our model, using only pre-race data, gave you'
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

/** Which "#1 at" to lead with: the editor's pick, else the best untied rank. */
export function pickNumberOne(d: WrappedDriver, editorial?: Editorial): NumberOne | null {
  const list = d.number_one
  return list.find(n => n.metric === editorial?.number_one) ?? list.find(n => !n.tied) ?? list[0] ?? null
}

export function buildCards(d: WrappedDriver, season: WrappedSeason, names: Record<string, string>, editorial: Editorial = {}): Card[] {
  const cards: Card[] = []
  const rounds = season.rounds
  const s = d.summary
  const who = (code: string) => names[code] ? surname(names[code]) : code
  const full = d.story === 'full'

  // Act 1 — hook
  cards.push(editorial.title
    ? { id: 'title', act: 1, claim: 'EDITORIAL', kicker: 'Your 2026, in one line', big: editorial.title,
        line: `${ordinal(s.position)} in the championship · ${plural(s.points, 'point')}`, receipt: editorial.title_reason ?? 'Written by the F1 Bulletin desk.' }
    : { id: 'title', act: 1, claim: 'DATA', kicker: `${d.name}'s 2026`, big: ordinal(s.position),
        line: `${plural(s.points, 'point')} from ${plural(s.starts, 'start')} for ${d.teams.join(' and ')}.`, receipt: 'Championship points include sprints. Ties are broken by Grand Prix countback.' })

  const top = full ? pickNumberOne(d, editorial) : null
  if (top) {
    const head = top.rank === 1 ? '#1 on the grid at' : top.rank <= 3 ? `Top ${top.rank} on the grid at` : null
    if (head) cards.push({
      id: 'number-one', act: 1, claim: top.metric.startsWith('model') || top.metric === 'beat_predicted_position' ? 'MODEL' : 'DATA',
      kicker: head, big: fmt(top.value, top.unit), line: top.label, detail: top.unit,
      receipt: `Ranked against the ${top.of} drivers with enough races for this measure${top.sample ? ` (${top.sample} in ${who(d.code)}'s sample)` : ''}.${top.tied ? ' Shared with another driver.' : ''}`,
    })
  }

  const oddity = d.oddities.find(o => o.text === editorial.oddity) ?? d.oddities[0]
  if (full && oddity) cards.push({
    id: 'oddity', act: 1, claim: 'DATA', kicker: 'The stat nobody noticed', big: '', line: oddity.text,
    receipt: oddity.shared_by > 1 ? `True of ${oddity.shared_by} drivers this season.` : 'True of no other driver this season.',
  })

  // Act 2 — story
  const c = d.counters
  cards.push({
    id: 'numbers', act: 2, claim: 'DATA', kicker: 'Your season in numbers', big: `${fmt(c.km, '')} km`,
    line: s.wins || s.podiums || s.poles
      ? [plural(s.wins, 'win'), plural(s.podiums, 'podium'), plural(s.poles, 'pole')].join(' · ')
      : `${plural(c.laps, 'racing lap')} · ${s.classified} of ${plural(s.starts, 'start')} classified`,
    detail: [
      c.laps_led ? `${duration(c.time_in_p1_min)} leading` : null,
      c.sc_laps ? `${duration(c.sc_min)} behind the Safety Car` : null,
      c.on_repeat ? `On repeat: ${ordinal(c.on_repeat.position)}, ${c.on_repeat.times} times` : null,
    ].filter(Boolean).join(' · '),
    receipt: 'Kilometres = Grand Prix laps completed × circuit length. Leading time sums lap times on laps finished in P1. Safety Car time sums lap times under a Safety Car or VSC.',
  })

  const genre = d.genre[0]
  if (full && genre) cards.push({
    id: 'genre', act: 2, claim: 'DATA', kicker: 'Your top genre', big: genre.label,
    line: genre.key === 'front_runner' && genre.value !== null ? `${Math.round(genre.value * 100)}% of racing laps in the top three.` : genre.description,
    detail: d.genre.slice(1, 3).length ? `Also on rotation: ${d.genre.slice(1, 3).map(g => g.label).join(' · ')}` : undefined,
    receipt: `Each style is ranked across the full-time grid; this is where ${who(d.code)} ranked highest (top ${Math.max(1, Math.round((1 - genre.percentile) * 100))}%). Saturday vs Sunday compares qualifying and finishing order among the cars that finished.`,
  })

  const high = d.weekends.high
  if (high && high.delta > 0) cards.push({
    id: 'high', act: 2, claim: high.expected_source === 'model' ? 'MODEL' : 'DATA', kicker: 'Your song of the summer',
    big: raceName(rounds, high.round), line: `Expected ${ordinal(high.expected)}. Finished ${ordinal(high.finish)}.`,
    detail: high.grid ? `Started ${ordinal(high.grid)}.` : undefined,
    receipt: `The biggest gap between ${high.expected_source === 'model' ? "our model's predicted position" : 'grid position'} and the result.`,
  })
  if (editorial.turning_point) cards.push({
    id: 'turning-point', act: 2, claim: 'EDITORIAL', kicker: 'The turning point', big: raceName(rounds, editorial.turning_point.round),
    line: editorial.turning_point.line, receipt: 'Chosen by the F1 Bulletin desk.',
  })

  const mate = [...d.garage].sort((a, b) => b.shared - a.shared)[0]
  if (mate && mate.shared >= 3) cards.push({
    id: 'garage', act: 2, claim: 'DATA', kicker: `Across the garage: ${who(mate.teammate)}`,
    big: `${mate.quali[0]}–${mate.quali[1]}`, line: 'in qualifying',
    detail: `Races ${mate.race_both_classified[0]}–${mate.race_both_classified[1]} when both finished · points ${fmt(mate.points[0], '')}–${fmt(mate.points[1], '')} · ${mate.shared} shared races${d.garage.length > 1 ? ` (${mate.team})` : ''}`,
    receipt: 'Only races where both drivers started for the same team count.',
  })

  const rival = d.rival
  if (full && rival) cards.push({
    id: 'rival', act: 2, claim: 'DATA', kicker: `Your rival: ${who(rival.driver)}`, big: `${rival.adjacent_laps} laps`,
    line: `side by side on the timing screen, one place apart.`,
    detail: `Over the season: ahead on ${rival.laps_ahead[0].toLocaleString('en-GB')} laps to ${who(rival.driver)}'s ${rival.laps_ahead[1].toLocaleString('en-GB')} · finished ahead ${rival.finished_ahead[0]}–${rival.finished_ahead[1]} · out-qualified ${rival.quali[0]}–${rival.quali[1]}`,
    receipt: 'Rival = the non-teammate this driver spent the most laps directly ahead of or behind.',
  })

  const beat = d.model.biggest_beat
  if (beat) {
    const point = d.model.series.find(p => p.round === beat.round)!
    cards.push({
      id: 'model', act: 2, claim: 'MODEL', kicker: 'The model doubted you',
      big: percent(beat.probability), line: `${forecastVoice(point)} a ${beat.outcome} chance of ${percent(beat.probability)} in ${raceFull(rounds, beat.round)}. ${point.finish === 1 ? 'You won.' : `You finished ${ordinal(point.finish!)}.`}${point.live && point.published ? ' Our bad.' : ''}`,
      detail: d.model.points_vs_expected !== null ? `${d.model.points_vs_expected >= 0 ? '+' : ''}${fmt(d.model.points_vs_expected, '')} points against our expectation over the season.` : undefined,
      receipt: 'One forecast per round: the one shown before the race where it exists; otherwise a replay that could only see data from before the race.',
    })
  }

  const whatIf = d.what_if.find(w => (w.position_when_out ?? 99) <= 10)
  if (full && whatIf) {
    const cause = editorial.causes?.[String(whatIf.round)] ?? whatIf.cause_confirmed
    cards.push({
      id: 'what-if', act: 2, claim: cause ? 'EDITORIAL' : 'DATA', kicker: 'The what-if', big: `${ordinal(whatIf.position_when_out!)}`,
      line: `on lap ${whatIf.laps_completed} of ${whatIf.race_laps} in ${raceFull(rounds, whatIf.round)}. Then ${cause ?? 'out of the race'}.`,
      receipt: cause ? 'Cause confirmed by the F1 Bulletin desk from team and FIA statements.' : 'Position at the end of the last lap completed. We name a cause only once it is confirmed.',
    })
  }

  // Act 3 — payoff
  cards.push({
    id: 'poster', act: 3, claim: editorial.award ? 'EDITORIAL' : 'DATA', kicker: editorial.award ? 'Your award' : 'Your season in one shape',
    big: editorial.award ?? `${ordinal(s.position)} · ${fmt(s.points, '')} pt${s.points === 1 ? '' : 's'}`,
    line: editorial.award_reason ?? `${s.classified} classified finish${s.classified === 1 ? '' : 'es'} from ${plural(s.starts, 'start')}.`,
    receipt: 'The line traces every Grand Prix finish; gaps are races not finished.',
  })
  return cards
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
