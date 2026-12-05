import { unstable_cache } from 'next/cache'
import { getNeonSql } from '@/lib/neon'
import type { Editorial, WrappedDriver, WrappedSeason } from '@/lib/wrapped'
import editorial2026 from '@/data/wrapped/editorial-2026.json'

export const WRAPPED_SEASON = 2026
// Flip to true at launch (spec §10): until then the pages work but ask search engines not to index them.
export const WRAPPED_PUBLIC = false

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
const cachedWrappedSeason = unstable_cache(readWrappedSeason, ['wrapped-season'], { revalidate: 3600, tags: ['wrapped'] })

export function getWrappedSeason(season = WRAPPED_SEASON) {
  return cachedWrappedSeason(season)
}

/** Editorial lines show only once approved, unless previewing drafts. */
export function getEditorial(code: string, preview: boolean): Editorial {
  const entry = (editorial2026 as Record<string, Editorial>)[code]
  if (!entry) return {}
  return entry.status === 'approved' || preview ? entry : {}
}
