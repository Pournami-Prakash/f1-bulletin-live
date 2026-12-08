import { unstable_cache } from 'next/cache'
import { getNeonSql } from '@/lib/neon'
import type { Editorial, WrappedDriver, WrappedSeason } from '@/lib/wrapped'
import editorial2026 from '@/data/wrapped/editorial-2026.json'
import { countPasses } from '@/lib/season-wrapped'

export const WRAPPED_SEASON = 2026
// Launched 5 Dec 2026: search engines may index the Wrapped pages.
export const WRAPPED_PUBLIC = true

async function readWrappedSeason(season: number) {
  const sql = getNeonSql('read')
  const [seasonRows, driverRows] = await Promise.all([
    sql`SELECT payload FROM wrapped_seasons WHERE season = ${season}`,
    sql`SELECT payload FROM wrapped_driver_seasons WHERE season = ${season}`,
  ])
  if (!seasonRows[0]) return null
  const drivers = driverRows.map(r => r.payload as WrappedDriver)
    .sort((a, b) => a.summary.position - b.summary.position)
  return { season: seasonRows[0].payload as WrappedSeason, drivers }
}

// Read on request, not at build time (the build has no database), and cached
// for an hour so every driver page shares one read of the season.
const cachedWrappedSeason = unstable_cache(readWrappedSeason, ['wrapped-season-v3-fan'], { revalidate: 3600, tags: ['wrapped'] })

export function getWrappedSeason(season = WRAPPED_SEASON) {
  return cachedWrappedSeason(season)
}

/** Editorial lines show only once approved, unless previewing drafts. */
export function getEditorial(code: string, preview: boolean): Editorial {
  const entry = (editorial2026 as Record<string, Editorial>)[code]
  if (!entry) return {}
  return entry.status === 'approved' || preview ? entry : {}
}

async function readFanCalendar(season: number) {
  const sql = getNeonSql('read')
  const rows = await sql`SELECT round, race_name, circuit_name, race_start_utc, is_sprint_weekend, is_completed
    FROM race_calendar WHERE season = ${season} AND race_start_utc IS NOT NULL ORDER BY round`
  return rows.map(r => ({ round: Number(r.round), name: String(r.race_name), circuit: String(r.circuit_name ?? ''),
    start: new Date(r.race_start_utc as string).toISOString(), sprint: r.is_sprint_weekend === true, raced: r.is_completed === true }))
}
const cachedFanCalendar = unstable_cache(readFanCalendar, ['fan-calendar'], { revalidate: 3600, tags: ['wrapped'] })
/** Every round's race start, sprint flag and status, for Fan Wrapped's weekends lap. */
export function getFanCalendar(season = WRAPPED_SEASON) {
  return cachedFanCalendar(season)
}

/** Stored reports are evidence of what was recorded, not findings about fault or retirement cause. */
export const getWrappedRaceReports = unstable_cache(async (season: number) => {
  return getNeonSql('read')`SELECT s.round, m.lap_number AS lap, m.message
    FROM race_control_messages m JOIN sessions s ON s.id = m.session_id
    WHERE s.season = ${season} AND s.session_type = 'R'
      AND m.message ~* 'INCIDENT|COLLISION|CONTACT|PENALT|DRIVE.THROUGH|STOP.GO|UNSAFE|STOPPED'
    ORDER BY s.round, m.lap_number NULLS LAST, m.id`
}, ['wrapped-race-reports'], { revalidate: 3600, tags: ['wrapped'] })

/** On-track passes per Grand Prix, counted from each lap's running order (see countPasses). */
export const getWrappedPasses = unstable_cache(async (season: number): Promise<Record<number, number>> => {
  const rows = await getNeonSql('read')`SELECT s.round, l.lap_number AS lap, l.driver_code AS driver, l.position,
      (l.pit_in_time_ms IS NOT NULL OR l.pit_out_time_ms IS NOT NULL) AS pit
    FROM laps l JOIN sessions s ON s.id = l.session_id
    WHERE s.season = ${season} AND s.session_type = 'R' AND l.position IS NOT NULL`
  const byRound = new Map<number, { lap: number; driver: string; position: number; pit: boolean }[]>()
  for (const r of rows) {
    const round = Number(r.round)
    if (!byRound.has(round)) byRound.set(round, [])
    byRound.get(round)!.push({ lap: Number(r.lap), driver: String(r.driver), position: Number(r.position), pit: r.pit === true })
  }
  return Object.fromEntries([...byRound].map(([round, laps]) => [round, countPasses(laps)]))
}, ['wrapped-passes'], { revalidate: 3600, tags: ['wrapped'] })
