'use client'
import { useState } from 'react'
// The season behind each Driver Wrapped chapter: race-by-race strips and bars, so no card is a headline on its own.
import { raceName, type WrappedRound, type WrappedStoryDriver } from '@/lib/wrapped'
import styles from './wrapped.module.css'

const done = (status: string) => ['Finished', 'Lapped'].includes(status)
const short = (rounds: WrappedRound[], r: number) => raceName(rounds, r).replace(/ Grand Prix$/, '')

/** Every round as a bar: taller is a better finish; wins, podiums and points get their own shade. */
export function SeasonStrip({ driver, rounds, highlight = [], caption }: { driver: WrappedStoryDriver; rounds: WrappedRound[]; highlight?: number[]; caption?: string }) {
  const by = new Map(driver.shape.map(p => [p.round, p]))
  const all = [...rounds].sort((a, b) => a.round - b.round)
  const label = (r: number) => { const p = by.get(r); return !p ? 'No start' : done(p.status) && p.finish ? 'P' + p.finish : p.status === 'Did not start' ? 'DNS' : 'DNF' }
  return <figure className={styles.seasonStrip}>
    <div className={styles.stripBars} role="img" aria-label={`Race by race: ${all.map(r => `${short(rounds, r.round)} ${label(r.round)}`).join(', ')}`}>
      {all.map(r => { const p = by.get(r.round), ok = p && done(p.status) && p.finish
        const result = !p ? 'none' : !ok ? 'out' : p.finish === 1 ? 'win' : p.finish! <= 3 ? 'podium' : p.finish! <= 10 ? 'points' : 'outside'
        return <div key={r.round} data-result={result} data-on={highlight.includes(r.round)} title={`${raceName(rounds, r.round)}: ${label(r.round)}`}>
          <b>{ok ? p.finish : result === 'none' ? '' : '×'}</b><i style={{ height: ok ? `${Math.max(8, (21 - p!.finish!) / 20 * 100)}%` : '4px' }} /><small>{r.round}</small></div> })}
    </div>
    <figcaption><span data-result="win">Win</span><span data-result="podium">Podium</span><span data-result="points">Points</span><span data-result="out">Out</span>{caption && <em>{caption}</em>}</figcaption>
  </figure>
}

type Series = { title: string; values: { round: number; value: number | null; hl?: boolean }[]; unit: string; key?: string }
/** A per-race series behind a season metric, only where the data has one that measures the same thing. Otherwise null: no chart beats a chart that tells a different story. */
export function raceSeries(driver: WrappedStoryDriver, metric: string): Series | null {
  const shape = driver.shape, rm = driver.race_metrics ?? []
  const from = (title: string, unit: string, f: (p: typeof shape[number]) => number | null): Series => ({ title, unit, values: shape.map(p => ({ round: p.round, value: f(p) })) })
  const fromMetrics = (title: string, unit: string, f: (r: typeof rm[number]) => number | null): Series => ({ title, unit, values: rm.map(r => ({ round: r.round, value: f(r) })) })
  switch (metric) {
    case 'points_from_outside_top10': return { title: 'Points race by race', key: 'Started outside the top 10', unit: 'pts', values: shape.map(p => ({ round: p.round, value: p.points ?? 0, hl: !!p.grid && p.grid > 10 })) }
    case 'sunday_merchant': return rm.length ? fromMetrics('Places gained from qualifying to the flag, among cars that finished', 'places', r => r.gain) : null
    case 'saturday_specialist': return rm.length ? fromMetrics('Places qualified ahead of where they finished, among cars that finished', 'places', r => r.gain === null ? null : -r.gain) : null
    case 'beat_predicted_position': { const v = driver.model.series.map(p => ({ round: p.round, value: p.predicted !== null && p.finish && done(p.status) ? Math.round((p.predicted - p.finish) * 10) / 10 : null }))
      return v.some(x => x.value !== null) ? { title: 'Places ahead of our predicted finish, race by race', unit: 'places', values: v } : null }
    case 'km': return rm.length ? fromMetrics('Laps completed, race by race', 'laps', r => r.laps) : null
    case 'points_per_start': case 'longest_points_streak': return from('Points, race by race', 'pts', p => p.points ?? 0)
    case 'laps_led': case 'time_in_p1_min': return rm.length ? fromMetrics('Laps led, race by race', 'laps', r => r.laps_led) : null
    case 'laps_in_top3': case 'front_runner': return rm.length ? fromMetrics('Share of laps in the top three, race by race', '%', r => r.laps ? Math.round(r.top3_laps / r.laps * 100) : null) : null
    case 'positions_gained_total': case 'best_recovery': return from('Places gained from grid to flag', 'places', p => p.grid && p.finish && done(p.status) ? p.grid - p.finish : null)
    case 'model_breaker': return { title: 'Points above or below what our model expected', unit: 'pts', values: driver.model.series.map(p => ({ round: p.round, value: p.expected_points === null ? null : Math.round(((p.points ?? 0) - p.expected_points) * 10) / 10 })) }
    case 'poles': return from('Starting grid slot, race by race', 'grid', p => p.grid ? 21 - p.grid : null)
    default: return null
  }
}

/** Bars per race for one series; negative values hang below the line. Tap a bar for its race and exact value. */
export function RaceBars({ series, rounds }: { series: Series; rounds: WrappedRound[] }) {
  const known = series.values.filter(v => v.value !== null) as { round: number; value: number; hl?: boolean }[]
  const contributors = known.filter(v => v.hl && v.value > 0)
  const best = (contributors.length ? contributors : known).reduce<typeof known[number] | undefined>((m, v) => !m || v.value > m.value ? v : m, undefined)
  const [picked, setPicked] = useState<number | undefined>(undefined)
  if (!known.length) return null
  const vals = known.map(v => v.value)
  const max = Math.max(...vals.map(Math.abs), 1), neg = vals.some(v => v < 0)
  const grid = series.unit === 'grid'
  const shown = (v: number) => grid ? 'P' + (21 - v) : v > 0 && neg ? '+' + v : String(v)
  const unit = grid ? '' : ' ' + series.unit
  const sel = known.find(v => v.round === (picked ?? best?.round))
  const selectedIndex = known.findIndex(v => v.round === sel?.round)
  return <figure className={styles.raceBars} data-neg={neg}>
    <figcaption>{series.title}{series.key && <em>{series.key}</em>}</figcaption>
    <div role="group" aria-label={`${series.title}: tap a race for its value`}>
      {series.values.map(v => <button type="button" key={v.round} aria-pressed={sel?.round === v.round} disabled={v.value === null}
        aria-label={`${raceName(rounds, v.round)}: ${v.value === null ? 'no data' : shown(v.value) + unit}`} onClick={() => setPicked(v.round)}>
        {v.value !== null && v.value !== 0 && <i data-neg={v.value < 0} data-hl={v.hl} style={{ height: `${Math.abs(v.value) / max * (neg ? 50 : 100)}%` }}><b>{shown(v.value)}</b></i>}
        <small>{v.round}</small></button>)}
    </div>
    <nav className={styles.raceControls} aria-label="Explore race values">
      <button type="button" disabled={selectedIndex <= 0} onClick={() => setPicked(known[selectedIndex - 1].round)}>← Previous race</button>
      <span>{selectedIndex + 1} / {known.length}</span>
      <button type="button" disabled={selectedIndex >= known.length - 1} onClick={() => setPicked(known[selectedIndex + 1].round)}>Next race →</button>
    </nav>
    {sel && <p className={styles.barReadout} aria-live="polite"><b>{raceName(rounds, sel.round)}</b><span>{shown(sel.value)}{unit}{sel.hl && series.key ? ` · ${series.key.toLowerCase()}` : ''}</span>{picked === undefined && <em>{contributors.length ? 'A race that contributed to this headline.' : 'Highest value in this series.'} Tap a bar or use the race controls.</em>}</p>}
  </figure>
}

/** Where the driver ranks on the whole grid, across the measures they rank best in. */
export function RankLadder({ driver, skip }: { driver: WrappedStoryDriver; skip?: string }) {
  const rows = driver.number_one.filter(m => m.metric !== skip).slice(0, 4)
  if (!rows.length) return null
  return <ul className={styles.rankLadder} aria-label="Where you rank on the grid">{rows.map(m => <li key={m.metric}>
    <b>#{m.rank}{m.tied ? '=' : ''}</b><span>{m.label}</span><i style={{ width: `${(m.of - m.rank + 1) / m.of * 100}%` }} /><small>{m.value.toLocaleString('en-GB', { maximumFractionDigits: 1 })} {m.unit.replace(/ \(.*\)/, '')}</small></li>)}</ul>
}

/** Every driving style, ranked against the full-time grid. */
export function StyleMix({ driver }: { driver: WrappedStoryDriver }) {
  return <ul className={styles.styleMix} aria-label="Your driving styles, ranked against the grid">{driver.genre.map((g, i) => <li key={g.key} data-top={i === 0}>
    <span>{g.label}</span><i style={{ width: `${Math.max(4, g.percentile * 100)}%` }} /><small>Top {Math.max(1, Math.round((1 - g.percentile) * 100))}%</small></li>)}</ul>
}

/** Metrics best told by every result in a row: wins, podiums and finishes. */
export const STRIP_METRICS = new Set(['wins', 'podiums', 'classified_rate', 'longest_classified_streak'])

export const STYLE_SERIES: Record<string, string> = { front_runner: 'front_runner', sunday_merchant: 'sunday_merchant', saturday_specialist: 'saturday_specialist' }
