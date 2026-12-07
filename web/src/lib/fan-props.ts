import { buildCards, teaser, TEAM_COLORS, titleDecided } from '@/lib/wrapped'
import { getFanCalendar, getWrappedSeason } from '@/lib/wrapped-data'
import { approvedOnly, lostPoints, shocksFor, type FanProps } from '@/lib/fan-wrapped'
import shortlists from '@/data/wrapped/fan-shortlists-2026.json'

/** Everything Fan Wrapped needs about the season. Shared by the page and the results API, so both read fans the same way. */
export async function getFanProps(): Promise<FanProps | null> {
  const [data, calendar] = await Promise.all([getWrappedSeason(), getFanCalendar().catch(() => [])])
  if (!data?.season.fan || !calendar.length) return null
  const fan = data.season.fan
  const names = Object.fromEntries(data.drivers.map(d => [d.code, d.name]))
  return {
    calendar, season: fan, shortlists: approvedOnly(shortlists),
    teams: Object.keys(TEAM_COLORS).filter(t => fan.team_standings.some(s => s.team === t)),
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
        },
      }
    }),
  }
}
