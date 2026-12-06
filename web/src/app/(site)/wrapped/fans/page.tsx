import type { Metadata } from 'next'
import { pageMetadata } from '@/lib/site-metadata'
import { buildCards, teaser, TEAM_COLORS, titleDecided } from '@/lib/wrapped'
import { getFanCalendar, getWrappedSeason, getWrappedRaceReports, WRAPPED_PUBLIC } from '@/lib/wrapped-data'
import { approvedOnly, lostPoints, shocksFor, type FanProps } from '@/lib/fan-wrapped'
import shortlists from '@/data/wrapped/fan-shortlists-2026.json'
import FanWrapped from './FanWrapped'
import styles from './fan.module.css'

// Rendered on request: the data is cached, and the build has no database.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  ...pageMetadata('Fan Wrapped 2026', 'Your 2026, according to you. Build your podiums, pick the biggest surprise, grade the teams, and find out what kind of F1 fan you are.', '/wrapped/fans', true),
  robots: { index: WRAPPED_PUBLIC, follow: true },
}

export default async function FanWrappedPage() {
  const [data, calendar, reports] = await Promise.all([getWrappedSeason(), getFanCalendar().catch(() => []), getWrappedRaceReports(2026).catch(() => null)])
  if (!data?.season.fan || !calendar.length) return <main id="main-content" className={styles.shell}><div className={styles.closed}><h1>Fan Wrapped is warming up.</h1><p>Your season, according to you, opens soon.</p></div></main>
  const names = Object.fromEntries(data.drivers.map(d => [d.code, d.name]))
  const props: FanProps = {
    calendar, season: data.season.fan, shortlists: approvedOnly(shortlists),
    teams: Object.keys(TEAM_COLORS).filter(t => data.season.fan!.team_standings.some(s => s.team === t)),
    raceNames: Object.fromEntries(data.season.rounds.map(r => [r.round, r.name])),
    drivers: data.drivers.map(d => {
      const mate = [...d.garage].sort((a, b) => b.shared - a.shared)[0]
      return {
        code: d.code, slug: d.slug, name: d.name, team: d.team, teams: d.teams, position: d.summary.position, points: d.summary.points,
        hook: teaser(buildCards(d, data.season, names, {}, { champion: titleDecided(data.season, calendar) })).hook,
        mate: mate ? { code: mate.teammate, quali: mate.quali, races: mate.race_both_classified } : null,
        lost_points: lostPoints(d.what_if), shocks: shocksFor(d),
        setbacks: {
          results: d.shape,
          retirements: d.what_if.map(w => ({ round: w.round, laps_completed: w.laps_completed, race_laps: w.race_laps, position_when_out: w.position_when_out, best_position_held: w.best_position_held, cause_confirmed: w.cause_confirmed })),
          reports: reports === null ? null : reports.filter(r => String(r.message).split(/[^A-Z0-9_]+/).includes(d.code)).map(r => ({ round: Number(r.round), lap: r.lap === null ? null : Number(r.lap), message: String(r.message) })),
          circumstances: d.shape.flatMap(r => { const laps = data.season.fan!.races[r.round]?.safety_car_laps; return laps?.length ? [{ round: r.round, safety_car_laps: laps.length }] : [] }),
        },
      }
    }),
  }
  return <FanWrapped {...props} />
}
