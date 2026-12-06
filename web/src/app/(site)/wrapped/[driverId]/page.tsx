import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { pageMetadata } from '@/lib/site-metadata'
import { buildCards, teamColor, titleDecided } from '@/lib/wrapped'
import { getEditorial, getFanCalendar, getWrappedRaceReports, getWrappedSeason, WRAPPED_PUBLIC } from '@/lib/wrapped-data'
import WrappedStory from '../WrappedStory'

// Rendered on request: the data is cached in getWrappedSeason, and the build has no database.
export const dynamic = 'force-dynamic'

type Params = { params: Promise<{ driverId: string }>; searchParams: Promise<{ preview?: string }> }

export async function generateMetadata({ params, searchParams }: Params): Promise<Metadata> {
  const [{ driverId }, { preview }] = await Promise.all([params, searchParams])
  const data = await getWrappedSeason()
  const d = data?.drivers.find(x => x.slug === driverId)
  if (!d) return {}
  return {
    ...pageMetadata(`${d.name}: F1 Wrapped 2026`, `${d.name}'s Formula 1 season in review: 2026 race stats, standout results, teammate comparisons and an interactive Driver Wrapped recap.`, `/wrapped/${d.slug}`, true),
    robots: { index: WRAPPED_PUBLIC && preview !== '1', follow: true },
  }
}

export default async function DriverWrappedPage({ params, searchParams }: Params) {
  const [{ driverId }, { preview }] = await Promise.all([params, searchParams])
  const [data, calendar, reports] = await Promise.all([getWrappedSeason(), getFanCalendar().catch(() => undefined), getWrappedRaceReports(2026).catch(() => null)])
  const d = data?.drivers.find(x => x.slug === driverId)
  if (!data || !d) notFound()
  const names = Object.fromEntries(data.drivers.map(x => [x.code, x.name]))
  const editorial = getEditorial(d.code, preview === '1')
  const cards = buildCards(d, data.season, names, editorial, { champion: calendar?.length ? titleDecided(data.season, calendar) : null })
  const color = teamColor(d.team)
  const rival = data.drivers.find(x => x.code === d.rival?.driver)
  const storyDriver = { code: d.code, slug: d.slug, name: d.name, number: d.number, team: d.team, teams: d.teams,
    summary: d.summary, counters: d.counters, genre: d.genre, weekends: d.weekends, garage: d.garage,
    rival: d.rival, model: d.model, shape: d.shape, number_one: d.number_one, oddities: d.oddities, race_metrics: d.race_metrics,
    what_if: d.what_if.map(({ round, laps_completed, race_laps, position_when_out, best_position_held, cause_confirmed }) => ({ round, laps_completed, race_laps, position_when_out, best_position_held, cause_confirmed })) }
  // Retirements, race-control reports and Safety Cars: evidence for the receipts, never a luck score.
  const races = data.season.fan?.races ?? {}
  const setbacks = {
    results: d.shape, retirements: storyDriver.what_if,
    reports: reports === null ? null : reports.filter(r => String(r.message).split(/[^A-Z0-9_]+/).includes(d.code)).map(r => ({ round: Number(r.round), lap: r.lap === null ? null : Number(r.lap), message: String(r.message) })),
    circumstances: d.shape.flatMap(r => { const laps = races[r.round]?.safety_car_laps; return laps?.length ? [{ round: r.round, safety_car_laps: laps.length }] : [] }),
  }
  return <WrappedStory driver={storyDriver} setbacks={setbacks} color={color} cards={cards} names={names} rounds={data.season.rounds}
    rivalHref={rival ? `/wrapped/${rival.slug}` : null} draft={editorial.status === 'draft'} />
}
