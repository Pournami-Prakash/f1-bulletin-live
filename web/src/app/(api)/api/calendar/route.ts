import { publicJson } from '@/lib/api'
import { logEvent } from '@/lib/observability'
import { getNeonSql } from '@/lib/neon'
import { isRaceOver, publishedSeason } from '@/lib/race-calendar'

export const revalidate = 300

export interface RaceRound {
  round:              number
  race_name:          string
  circuit_name:       string
  city:               string
  country:            string
  country_code:       string
  flag_emoji:         string
  fp1_date:           string | null
  fp2_date:           string | null
  fp3_date:           string | null
  quali_date:         string | null
  sprint_quali_date:  string | null
  sprint_date:        string | null
  race_date:          string
  race_start_utc:     string
  circuit_length_km:  number | null
  race_laps:          number | null
  lap_record:         string | null
  lap_record_holder:  string | null
  lap_record_year:    number | null
  drs_zones:          number | null
  is_sprint_weekend:  boolean
  is_completed:       boolean
  season:             number
  created_at:         string
  updated_at:         string
}

async function loadSeason(season: number): Promise<RaceRound[]> {
  const sql = getNeonSql()
  const rows = await sql`
    SELECT *
    FROM (
      SELECT DISTINCT ON (
        season,
        race_date,
        LOWER(TRIM(circuit_name))
      ) *
      FROM race_calendar
      WHERE season = ${season}
      ORDER BY
        season,
        race_date,
        LOWER(TRIM(circuit_name)),
        round ASC,
        updated_at DESC
    ) normalized_calendar
    ORDER BY round
  ` as RaceRound[]
  return rows.length ? rows : publishedSeason(season)
}

/** ?season=YYYY returns that season; without it, the season with the next race. */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const requested = Number.parseInt(searchParams.get('season') ?? '', 10)

  try {
    if (Number.isFinite(requested)) return publicJson(await loadSeason(requested))

    const year = new Date().getUTCFullYear()
    const current = await loadSeason(year)
    if (current.some(race => !isRaceOver(race))) return publicJson(current)
    const next = await loadSeason(year + 1)
    return publicJson(next.length ? next : current)
  } catch {
    logEvent('error', 'api_failed', { route: '/api/calendar' })
    return publicJson(
      { error: 'Failed to fetch calendar' },
      { status: 500 }
    )
  }
}
