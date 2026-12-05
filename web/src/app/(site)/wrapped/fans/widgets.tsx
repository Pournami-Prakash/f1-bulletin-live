'use client'
import { useEffect, useId, useState, type CSSProperties } from 'react'
import { useReducedMotion } from 'framer-motion'
import { Minus, Plus } from 'lucide-react'
import { isNight, localHour, letter, luckRanking, type CalendarRound, type FanRace } from '@/lib/fan-wrapped'
import { surname } from '@/lib/wrapped'
import styles from './fan.module.css'

export type Option = { id: string; label: string; sub?: string }

/** Fill the podium in order, or select an occupied place to replace it without promoting the other picks. */
export function PodiumPicker({ options, value, onChange, label }: { options: Option[]; value: string[]; onChange: (v: string[]) => void; label: string }) {
  const [editing, setEditing] = useState<number | null>(null)
  const [q, setQ] = useState('')
  const slot = editing ?? (value.length < 3 ? value.length : null)
  const place = (id: string) => {
    if (slot === null) { const at = value.indexOf(id); if (at >= 0) setEditing(at); return }
    const next = [...value], at = next.indexOf(id)
    if (at >= 0 && at !== slot) {
      // Swapping two occupied places keeps the ballot unique.
      if (!next[slot]) { setEditing(at); return }
      next[at] = next[slot]
    }
    next[slot] = id
    onChange(next)
    setEditing(null)
  }
  const long = options.length > 12
  const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const shown = q ? options.filter(o => value.includes(o.id) || norm(`${o.label} ${o.sub ?? ''}`).includes(norm(q))) : options
  const hint = editing !== null ? `Choose your new P${editing + 1}. Other places stay put; choosing another podium pick swaps the two.`
    : value.length < 3 ? `First tap is P1, then P2, then P3. Next tap is P${value.length + 1}.`
    : 'Podium full. Tap a podium place to replace it.'
  return <div className={styles.podiumPicker}>
    <ol className={styles.podiumSteps} aria-label={label + ': your podium'}>
      {[1, 0, 2].map(i => { const id = value[i], o = options.find(x => x.id === id); return <li key={i} data-step={i + 1}>
        <button type="button" disabled={i > value.length} aria-pressed={editing === i} onClick={() => setEditing(editing === i ? null : i)} aria-label={`P${i + 1}: ${o?.label ?? 'Empty'}. ${o ? 'Replace' : 'Choose'}`}><b>{o?.label ?? `P${i + 1}`}</b></button>
        <i>{i + 1}</i></li> })}
    </ol>
    <p className={styles.pickHint} aria-live="polite">{hint}</p>
    {long && <label className={styles.pickSearch}><span>Find</span><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Name or team" autoComplete="off" /></label>}
    <div className={styles.chips} role="group" aria-label={label + ': choose three, in order'}>
      {shown.length === 0 && <p className={styles.pickHint}>No match for “{q}”.</p>}
      {shown.map(o => { const at = value.indexOf(o.id); return <button type="button" key={o.id} aria-pressed={at >= 0} disabled={at < 0 && slot === null} onClick={() => place(o.id)}>
        {at >= 0 && <b>P{at + 1}</b>}{o.label}{o.sub && <small>{o.sub}</small>}</button> })}
    </div>
  </div>
}

export function Choice({ options, value, onChange, label }: { options: Option[]; value?: string; onChange: (v: string) => void; label: string }) {
  return <div className={styles.chips} role="radiogroup" aria-label={label}>
    {options.map(o => <button type="button" role="radio" key={o.id} aria-checked={value === o.id} onClick={() => onChange(o.id)}>{o.label}{o.sub && <small>{o.sub}</small>}</button>)}
  </div>
}

/** A slider with ±1 buttons (spec §7). */
export function Stepper({ value, min, max, onChange, label, format = String }: { value: number; min: number; max: number; onChange: (v: number) => void; label: string; format?: (v: number) => string }) {
  const id = useId(), set = (v: number) => onChange(Math.max(min, Math.min(max, v)))
  return <div className={styles.stepper}>
    <label htmlFor={id}>{label}<output>{format(value)}</output></label>
    <div><button type="button" aria-label={`${label}: one less`} onClick={() => set(value - 1)}><Minus size={16} /></button>
      <input id={id} type="range" min={min} max={max} value={value} onChange={e => set(Number(e.target.value))} />
      <button type="button" aria-label={`${label}: one more`} onClick={() => set(value + 1)}><Plus size={16} /></button></div>
  </div>
}

/** Every race start on a 24-hour line in the fan's time zone; the alarm races are listed by name. */
export function AlarmClock({ calendar, tz, quiet }: { calendar: CalendarRound[]; tz: string; quiet?: boolean }) {
  const starts = calendar.map(r => ({ r, h: localHour(r.start, tz) })).sort((x, y) => x.h - y.h)
  const night = starts.filter(x => isNight(x.h))
  const time = (utc: string) => new Date(utc).toLocaleTimeString('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit' })
  const day = (utc: string) => new Date(utc).toLocaleDateString('en-GB', { timeZone: tz, weekday: 'short' })
  const stack: Record<number, number> = {}
  const dots = starts.map(({ r, h }) => { const k = Math.floor(h); stack[k] = (stack[k] ?? 0) + 1; return { r, h, n: stack[k] } })
  return <div className={styles.alarm} aria-live="polite">
    {!quiet && <p className={styles.alarmCount}><strong>{night.length}</strong> {night.length === 1 ? 'alarm' : 'alarms'} between 11 pm and 6 am{night.length >= 5 ? '. Your alarm deserves a podium.' : night.length ? '. Your sleep mostly survived.' : '. Every race at a civilised hour.'}</p>}
    <div className={styles.dayLine} role="img" aria-label={`Race start times in ${tz}: ${night.length} between 11 pm and 6 am`}>
      <span className={styles.nightZone} style={{ left: 0, width: `${6 / 24 * 100}%` }} /><span className={styles.nightZone} style={{ left: `${23 / 24 * 100}%`, width: `${1 / 24 * 100}%` }} />
      {dots.map(({ r, h, n }) => <i key={r.round} data-night={isNight(h)} style={{ left: `${h / 24 * 100}%`, bottom: `${22 + (n - 1) * 11}px` }} title={r.name} />)}
      {[0, 6, 12, 18, 24].map(h => <small key={h} style={{ left: `${h / 24 * 100}%` }}>{String(h).padStart(2, '0')}:00</small>)}
    </div>
    {night.length > 0 && <ul className={styles.alarmList}>{night.map(({ r }) => <li key={r.round}><b>{day(r.start)} {time(r.start)}</b>{r.name}</li>)}</ul>}
  </div>
}

/** The data's luckiest and unluckiest drivers on one diverging chart: name, bar and value on a single row, your P1 marked. */
export function LuckBoard({ drivers, gains, mine, name }: { drivers: { code: string; lost_points: number }[]; gains: Record<string, number>; mine?: string; name: (c: string) => string }) {
  const { lucky, unlucky, markers } = luckRanking(drivers, gains)
  const rows = [...lucky, ...unlucky.slice().reverse()]
  if (mine && markers[mine] !== undefined && !rows.some(([c]) => c === mine)) rows.push([mine, markers[mine]])
  rows.sort((x, y) => y[1] - x[1])
  const fact = (c: string) => { const g = gains[c] ?? 0, d = drivers.find(x => x.code === c); return `${g >= 0 ? '+' : ''}${g} places under Safety Cars, ${d?.lost_points ?? 0} potential points at retirement` }
  return <figure className={styles.luckBoard}>
    <p className={styles.luckAxis} aria-hidden="true"><span>← Unlucky</span><span>Lucky →</span></p>
    <ul>{rows.map(([c, v]) => <li key={c} data-mine={c === mine} data-lucky={v >= 0} title={fact(c)}>
      <span className={styles.luckName}>{surname(name(c))}{c === mine && <em>Your P1</em>}</span>
      <span className={styles.luckBar}><i style={{ width: `${Math.max(2, Math.abs(v) * 50)}%`, [v >= 0 ? 'left' : 'right']: '50%' } as CSSProperties} /></span>
      <b className={styles.luckValue}>{v >= 0 ? '+' : '−'}{Math.round(Math.abs(v) * 100)}</b>
      <span className={styles.srOnly}>{v >= 0 ? 'Lucky' : 'Unlucky'}: {fact(c)}</span></li>)}</ul>
    <figcaption className={styles.small}>Scale: −100 (unluckiest) to +100 (luckiest), normalised across this grid. Luck score: places gained or lost under Safety Cars, minus half the points a driver would have scored had they kept the top-ten place they were in when they retired. A rough guide, not a verdict: a retirement isn’t always bad luck.</figcaption>
  </figure>
}

/** Every shock on one ladder by our model's odds, the fan's pick highlighted. */
export function OddsLadder({ shocks, picked, label }: { shocks: { id: string; probability: number; driver: string; round: number }[]; picked: string; label: (s: { driver: string; round: number }) => string }) {
  const max = Math.max(...shocks.map(s => s.probability), 0.01)
  return <ul className={styles.odds} aria-label="Our model’s odds for every shock">{[...shocks].sort((x, y) => x.probability - y.probability).map(s => <li key={s.id} data-on={s.id === picked}>
    <span>{label(s)}</span><i style={{ width: `${Math.max(2, s.probability / max * 100)}%` }} /><b>{(s.probability * 100).toFixed(s.probability < 0.1 ? 1 : 0)}%</b></li>)}</ul>
}

/** The leading cars lap by lap; plays itself once, then the scrubber is the fan's. */
export function Replay({ race, names }: { race: FanRace; names: (c: string) => string }) {
  const reduced = useReducedMotion(), total = race.replay.length
  const [lap, setLap] = useState(reduced ? total : 1)
  useEffect(() => {
    if (reduced || total < 2) return
    const t = window.setInterval(() => setLap(l => { if (l >= total) { window.clearInterval(t); return l } return l + 1 }), Math.max(25, 2400 / total))
    return () => window.clearInterval(t)
  }, [reduced, total])
  const id = useId(), row = race.replay[Math.max(lap, 1) - 1] ?? [], sc = new Set(race.safety_car_laps)
  return <div className={styles.replay}>
    <ol aria-live="off">{row.map((code, i) => <li key={code} style={{ transform: `translateY(${i * 100}%)` }}><b>P{i + 1}</b>{surname(names(code))}</li>)}</ol>
    <div className={styles.replayTrack} aria-hidden="true">{race.replay.map((_, i) => <i key={i} data-sc={sc.has(i + 1)} data-lead={race.lead_changes.includes(i + 1)} data-past={i < lap} />)}</div>
    <label htmlFor={id} className={styles.replayLabel}>Lap {lap} of {total}{sc.has(lap) ? ' · Safety Car' : ''}</label>
    <input id={id} type="range" min={1} max={total} value={lap} onChange={e => setLap(Number(e.target.value))} aria-label="Replay lap" />
    <p className={styles.small}>{race.lead_changes.length} lead {race.lead_changes.length === 1 ? 'change' : 'changes'}{race.safety_car_laps.length ? ` · Safety Car or VSC on ${race.safety_car_laps.length} laps` : ' · no Safety Car'}. Marks on the bar: lead changes (tall) and Safety Car laps (shaded).</p>
  </div>
}

/** Fan's ranking (by grade) on the left, the real standings on the right. */
export function Slope({ grades, standings, highlight }: { grades: Record<string, number>; standings: { team: string; position: number }[]; highlight?: string }) {
  const teams = standings.map(s => s.team), ranked = [...teams].sort((a, b) => (grades[b] ?? 0) - (grades[a] ?? 0) || a.localeCompare(b))
  const y = (i: number) => 18 + i * 26, h = y(teams.length - 1) + 14
  return <svg className={styles.slope} viewBox={`0 0 320 ${h}`} role="img" aria-label="Your team ranking by grade beside the real constructors’ standings">
    <text x="6" y="10" className={styles.axis}>YOU</text><text x="314" y="10" textAnchor="end" className={styles.axis}>STANDINGS</text>
    {ranked.map((t, i) => { const j = standings.find(s => s.team === t)!.position - 1, on = t === highlight; return <g key={t} data-on={on}>
      <line x1="112" y1={y(i) + 4} x2="208" y2={y(j) + 4} />
      <text x="106" y={y(i) + 8} textAnchor="end">{t} {letter(grades[t] ?? 0)}</text>
      <text x="214" y={y(j) + 8}>P{j + 1} {t}</text></g> })}
  </svg>
}
