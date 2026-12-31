import type { RaceRound } from '@/app/(api)/api/calendar/route'

/** A race still counts as the current one for this long after lights out. */
export const RACE_BUFFER_MS = 3 * 60 * 60 * 1000

export const isRaceOver = (race: Pick<RaceRound, 'race_start_utc'>, now = Date.now()) =>
  new Date(race.race_start_utc).getTime() + RACE_BUFFER_MS <= now

type Seed = [name: string, circuit: string, city: string, country: string, code: string,
  raceDate: string, startUtc: string, sprint: boolean, km: number, laps: number]

// FIA 2027 calendar and start times, published Sept/Dec 2026. Used only until
// race_calendar has its own 2027 rows. Lengths and laps are the last known values.
const SEASON_2027: Seed[] = [
  ['Bahrain Grand Prix', 'Bahrain International Circuit', 'Sakhir', 'Bahrain', 'BH', '2027-03-14', '2027-03-14T15:00:00Z', true, 5.412, 57],
  ['Saudi Arabian Grand Prix', 'Jeddah Corniche Circuit', 'Jeddah', 'Saudi Arabia', 'SA', '2027-03-21', '2027-03-21T18:00:00Z', false, 6.174, 50],
  ['Australian Grand Prix', 'Albert Park Circuit', 'Melbourne', 'Australia', 'AU', '2027-04-04', '2027-04-04T05:00:00Z', true, 5.278, 58],
  ['Japanese Grand Prix', 'Suzuka International Racing Course', 'Suzuka', 'Japan', 'JP', '2027-04-11', '2027-04-11T06:00:00Z', true, 5.807, 53],
  ['Chinese Grand Prix', 'Shanghai International Circuit', 'Shanghai', 'China', 'CN', '2027-04-18', '2027-04-18T07:00:00Z', false, 5.451, 56],
  ['Miami Grand Prix', 'Miami International Autodrome', 'Miami', 'United States', 'US', '2027-05-02', '2027-05-02T20:00:00Z', false, 5.412, 57],
  ['Canadian Grand Prix', 'Circuit Gilles Villeneuve', 'Montreal', 'Canada', 'CA', '2027-05-23', '2027-05-23T19:00:00Z', true, 4.361, 70],
  ['Monaco Grand Prix', 'Circuit de Monaco', 'Monte Carlo', 'Monaco', 'MC', '2027-06-06', '2027-06-06T13:00:00Z', true, 3.337, 78],
  ['Portuguese Grand Prix', 'Autodromo Internacional do Algarve', 'Portimão', 'Portugal', 'PT', '2027-06-20', '2027-06-20T14:00:00Z', false, 4.653, 66],
  ['British Grand Prix', 'Silverstone Circuit', 'Silverstone', 'United Kingdom', 'GB', '2027-07-04', '2027-07-04T14:00:00Z', true, 5.891, 52],
  ['Austrian Grand Prix', 'Red Bull Ring', 'Spielberg', 'Austria', 'AT', '2027-07-11', '2027-07-11T13:00:00Z', false, 4.318, 71],
  ['Belgian Grand Prix', 'Circuit de Spa-Francorchamps', 'Spa', 'Belgium', 'BE', '2027-07-25', '2027-07-25T13:00:00Z', false, 7.004, 44],
  ['Hungarian Grand Prix', 'Hungaroring', 'Budapest', 'Hungary', 'HU', '2027-08-01', '2027-08-01T13:00:00Z', false, 4.381, 70],
  ['Italian Grand Prix', 'Autodromo Nazionale Monza', 'Monza', 'Italy', 'IT', '2027-09-05', '2027-09-05T13:00:00Z', true, 5.793, 53],
  ['Spanish Grand Prix', 'Madrid Street Circuit', 'Madrid', 'Spain', 'ES', '2027-09-12', '2027-09-12T13:00:00Z', false, 5.5, 55],
  ['Azerbaijan Grand Prix', 'Baku City Circuit', 'Baku', 'Azerbaijan', 'AZ', '2027-09-26', '2027-09-26T11:00:00Z', false, 6.003, 51],
  ['Turkish Grand Prix', 'Istanbul Park', 'Istanbul', 'Türkiye', 'TR', '2027-10-03', '2027-10-03T12:00:00Z', false, 5.338, 58],
  ['Singapore Grand Prix', 'Marina Bay Street Circuit', 'Singapore', 'Singapore', 'SG', '2027-10-10', '2027-10-10T12:00:00Z', false, 4.94, 62],
  ['United States Grand Prix', 'Circuit of The Americas', 'Austin', 'United States', 'US', '2027-10-24', '2027-10-24T20:00:00Z', false, 5.513, 56],
  ['Mexico City Grand Prix', 'Autodromo Hermanos Rodriguez', 'Mexico City', 'Mexico', 'MX', '2027-10-31', '2027-10-31T20:00:00Z', false, 4.304, 71],
  ['São Paulo Grand Prix', 'Autodromo Jose Carlos Pace', 'São Paulo', 'Brazil', 'BR', '2027-11-07', '2027-11-07T17:00:00Z', true, 4.309, 71],
  ['Las Vegas Grand Prix', 'Las Vegas Strip Circuit', 'Las Vegas', 'United States', 'US', '2027-11-20', '2027-11-21T04:00:00Z', false, 6.201, 50],
  ['Qatar Grand Prix', 'Lusail International Circuit', 'Lusail', 'Qatar', 'QA', '2027-12-05', '2027-12-05T16:00:00Z', true, 5.38, 57],
  ['Abu Dhabi Grand Prix', 'Yas Marina Circuit', 'Abu Dhabi', 'United Arab Emirates', 'AE', '2027-12-12', '2027-12-12T13:00:00Z', true, 5.281, 58],
]

function toRound(seed: Seed, index: number, now: number): RaceRound {
  const [race_name, circuit_name, city, country, country_code, race_date, race_start_utc, sprint, km, laps] = seed
  const daysBefore = (n: number) =>
    new Date(Date.parse(`${race_date}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10)
  return {
    round: index + 1, race_name, circuit_name, city, country, country_code,
    flag_emoji: String.fromCodePoint(...[...country_code].map(c => 0x1f1a5 + c.charCodeAt(0))),
    fp1_date: daysBefore(2),
    fp2_date: sprint ? null : daysBefore(2),
    fp3_date: sprint ? null : daysBefore(1),
    quali_date: daysBefore(1),
    sprint_quali_date: sprint ? daysBefore(2) : null,
    sprint_date: sprint ? daysBefore(1) : null,
    race_date, race_start_utc,
    circuit_length_km: km, race_laps: laps,
    lap_record: null, lap_record_holder: null, lap_record_year: null, drs_zones: null,
    is_sprint_weekend: sprint,
    is_completed: isRaceOver({ race_start_utc }, now),
    season: 2027,
    created_at: '2026-12-31T00:00:00Z', updated_at: '2026-12-31T00:00:00Z',
  }
}

/** Published schedule for a season the database does not have yet, or []. */
export function publishedSeason(season: number, now = Date.now()): RaceRound[] {
  return season === 2027 ? SEASON_2027.map((seed, i) => toRound(seed, i, now)) : []
}
