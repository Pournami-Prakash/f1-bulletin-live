'use client'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useReducedMotion } from 'framer-motion'
import { Minus, Plus } from 'lucide-react'
import { isNight, localHour, letter, type FanDriver, type CalendarRound, type FanRace, type LinkPreview } from '@/lib/fan-wrapped'
import { circuitOutlineName, surname } from '@/lib/wrapped'
import { CIRCUITS } from '@/components/circuit_paths'
import styles from './fan.module.css'

export type Option = { id: string; label: string; sub?: string; art?: ReactNode; image?: string }

/** A photo from the publisher's own site, shown with no referrer and loaded only when scrolled to. */
export function Pic({ src, className, alt = '' }: { src?: string; className?: string; alt?: string }) {
  if (!src) return null
  // eslint-disable-next-line @next/next/no-img-element -- publisher-hosted photos and portraits, from several hosts
  return <img className={className} src={src} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
}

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
        <button type="button" disabled={i > value.length} aria-pressed={editing === i} onClick={() => setEditing(editing === i ? null : i)} aria-label={`P${i + 1}: ${o?.label ?? 'Empty'}. ${o ? 'Replace' : 'Choose'}`}>{o?.image && <Pic src={o.image} className={styles.stepPic} />}<b>{o?.label ?? `P${i + 1}`}</b></button>
        <i>{i + 1}</i></li> })}
    </ol>
    <p className={styles.pickHint} aria-live="polite">{hint}</p>
    {long && <label className={styles.pickSearch}><span>Find</span><input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Name or team" autoComplete="off" /></label>}
    <div className={styles.chips} role="group" aria-label={label + ': choose three, in order'}>
      {shown.length === 0 && <p className={styles.pickHint}>No match for “{q}”.</p>}
      {shown.map(o => { const at = value.indexOf(o.id); return <button type="button" key={o.id} aria-pressed={at >= 0} disabled={at < 0 && slot === null} onClick={() => place(o.id)} data-face={o.image ? true : undefined}>
        {o.image && <Pic src={o.image} />}<span>{at >= 0 && <b>P{at + 1}</b>}{o.label}{o.sub && <small>{o.sub}</small>}</span></button> })}
    </div>
  </div>
}

export function Choice({ options, value, onChange, label }: { options: Option[]; value?: string; onChange: (v: string) => void; label: string }) {
  return <div className={styles.chips} role="radiogroup" aria-label={label}>
    {options.map(o => { const art = o.image ? <Pic src={o.image} /> : o.art; return <button type="button" role="radio" key={o.id} aria-checked={value === o.id} onClick={() => onChange(o.id)} data-art={art ? true : undefined} data-photo={o.image ? true : undefined}>{art}{art ? <span>{o.label}{o.sub && <small>{o.sub}</small>}</span> : <>{o.label}{o.sub && <small>{o.sub}</small>}</>}</button> })}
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

/** Separate observed setbacks from context and from causes that have not been audited. */
export function SeasonCircumstances({ drivers, mine, race }: { drivers: Pick<FanDriver, 'code' | 'name' | 'setbacks'>[]; mine?: string; race: (round: number) => string }) {
  const [picked, setPicked] = useState(mine ?? drivers[0]?.code)
  const [view, setView] = useState('setbacks')
  const d = drivers.find(d => d.code === picked) ?? drivers[0]
  if (!d) return null
  const data = d.setbacks
  const retired = data?.results.filter(r => r.status === 'Retired') ?? []
  const excluded = data?.results.filter(r => ['Did not start', 'Disqualified'].includes(r.status)) ?? []
  const unresolved = retired.filter(r => !data?.retirements.find(w => w.round === r.round)?.cause_confirmed).length
  const reports = [...new Map((data?.reports ?? []).map(r => [r.round + ':' + r.message, r])).values()]
  const many = drivers.length > 1, circumstances = data?.circumstances ?? []
  const reportRounds = [...new Set(reports.map(r => r.round))].sort((a,b) => a-b)
  const points = [25,18,15,12,10,8,6,4,2,1]
  return <section className={styles.seasonCircumstances} aria-label="Season setbacks and circumstances">
    {many && <><label className={styles.luckSelect}>Explore a driver<select value={d.code} onChange={e => { setPicked(e.target.value); setView('setbacks') }}>{drivers.map(d => <option key={d.code} value={d.code}>{d.name}{d.code === mine ? ' · your P1' : ''}</option>)}</select></label>
    <div className={styles.chips} role="group" aria-label="Quick driver comparison">{drivers.slice(0,3).map(x => <button type="button" key={x.code} aria-pressed={d.code === x.code} onClick={() => { setPicked(x.code); setView('setbacks') }}>{surname(x.name)}</button>)}</div></>}
    {!data ? <p>Race-level coverage is unavailable for this driver. Missing records are not counted as zero setbacks.</p> : <>
      <dl className={styles.setbackTotals}><div><dt>Retirements</dt><dd>{retired.length}</dd></div><div><dt>Retirement causes unconfirmed</dt><dd>{unresolved}</dd></div><div><dt>Race-control reports</dt><dd>{data.reports == null ? 'Unavailable' : reports.length}</dd></div></dl>
      <p className={styles.coverageNote}>Cause and impact coverage is incomplete. Missing records are never counted as zero.</p>
      <div className={styles.chips} role="group" aria-label="Evidence categories">{[['setbacks','Retirements & exclusions'],['reports','Incidents & penalties'],['context','Race circumstances']].map(([id,label]) => <button type="button" key={id} aria-pressed={view === id} onClick={() => setView(id)}>{label}</button>)}</div>
      <div className={styles.setbackEvidence} aria-live="polite">
        {view === 'setbacks' && <>{[...retired,...excluded].sort((a,b) => a.round-b.round).map(r => {
          const w = data.retirements.find(w => w.round === r.round), recorded = w?.position_when_out, position = Number.isInteger(recorded) && recorded! > 0 ? recorded! : null, potential = position && position <= 10 ? points[position-1] : null
          return <article key={r.round}><p className={styles.evidenceRace}>R{r.round} · {race(r.round)}</p><h3>{r.status === 'Retired' ? 'Retirement' : r.status}</h3>
            <p>{r.status === 'Retired' ? w?.cause_confirmed ?? 'Cause unconfirmed in this dataset.' : 'Result recorded; reason not classified in this dataset.'}</p>
            {w && <p>Last recorded lap: {w.laps_completed}. {position === null || position === undefined ? 'Position at retirement unavailable. No points estimate.' : `Last recorded position: P${position}.`}</p>}
            {potential !== null && <p className={styles.hypothetical}>If P{position} had been held to the finish: {potential} GP points. Hypothetical; these are not measured points lost.</p>}
            <small>Source: stored race result{w ? ' and lap records' : ''}.</small>
          </article>
        })}{!retired.length && !excluded.length && <p>No retirements, DNS or disqualifications recorded in this driver’s GP results. This does not mean the season had no setbacks.</p>}</>}
        {view === 'reports' && <>{data.reports == null ? <p>Race-control reports could not be loaded. Coverage is unavailable.</p> : !reports.length ? <p>No matching incident or penalty reports found. This does not establish an incident-free season.</p> : reportRounds.map(round => <details className={styles.reportRace} key={round}><summary>R{round} · {race(round)} · {reports.filter(r => r.round === round).length} reports</summary><p>Source: stored race-control messages. Multiple reports may concern the same incident; these are not counts of separate incidents. No fault or retirement cause inferred.</p><ol>{reports.filter(r => r.round === round).map((r,i) => <li key={i}><small>{r.lap === null ? 'Lap unavailable' : `Lap ${r.lap}`}</small><p>{r.message}</p></li>)}</ol></details>)}</>}
        {view === 'context' && <><p>Safety Car / VSC exposure is race context, not a measure of benefit or harm. Pit stops and restart effects are not isolated here.</p><ul className={styles.contextList}>{circumstances.map(c => <li key={c.round}><span>R{c.round} · {race(c.round)}</span><b>{c.safety_car_laps} laps</b></li>)}</ul><small>Race-wide track status; not necessarily laps this driver completed. Source: stored track-status records.</small>{!circumstances.length && <p>No neutralised laps available in the linked race records. Unrecorded circumstances remain unknown.</p>}</>}
      </div>
      <details className={styles.coverageDetails}><summary>What is and isn’t verified</summary><p>Mechanical causes, driver fault, strategy losses, pit-stop delays and weather impacts have not been systematically audited. A race-control investigation does not establish fault or a retirement cause. Reports may include investigations, decisions and penalty-served messages for the same event. Hypothetical points assume a recorded position was held to the finish.</p></details>
    </>}
  </section>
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
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => {
    if (reduced || total < 2) return
    const t = window.setInterval(() => setLap(l => { if (l >= total) { window.clearInterval(t); return l } return l + 1 }), Math.max(25, 2400 / total))
    timer.current = t
    return () => window.clearInterval(t)
  }, [reduced, total])
  const id = useId(), row = race.replay[Math.max(lap, 1) - 1] ?? [], sc = new Set(race.safety_car_laps)
  return <div className={styles.replay}>
    <ol aria-live="off">{row.map((code, i) => <li key={code} style={{ transform: `translateY(${i * 100}%)` }}><b>P{i + 1}</b>{surname(names(code))}</li>)}</ol>
    <div className={styles.replayTrack} aria-hidden="true">{race.replay.map((_, i) => <i key={i} data-sc={sc.has(i + 1)} data-lead={race.lead_changes.includes(i + 1)} data-past={i < lap} />)}</div>
    <label htmlFor={id} className={styles.replayLabel}>Lap {lap} of {total}{sc.has(lap) ? ' · Safety Car' : ''}</label>
    <input id={id} type="range" min={1} max={total} value={lap} onChange={e => { window.clearInterval(timer.current); setLap(Number(e.target.value)) }} aria-label="Replay lap" />
    <p className={styles.small}>{race.lead_changes.length} lead {race.lead_changes.length === 1 ? 'change' : 'changes'}{race.safety_car_laps.length ? ` · Safety Car or VSC on ${race.safety_car_laps.length} laps` : ' · no Safety Car'}. Marks on the bar: lead changes (tall) and Safety Car laps (shaded).</p>
  </div>
}

/** Fan's ranking (by grade) on the left, the real standings on the right. */
export function Slope({ grades, standings, highlight, fans = false }: { grades: Record<string, number>; standings: { team: string; position: number }[]; highlight?: string; fans?: boolean }) {
  const teams = standings.filter(s => grades[s.team] !== undefined).map(s => s.team), ranked = [...teams].sort((a, b) => grades[b] - grades[a] || a.localeCompare(b))
  const y = (i: number) => 18 + i * 26, h = y(Math.max(standings.length - 1, 0)) + 14
  return <svg className={styles.slope} viewBox={`0 0 320 ${h}`} role="img" aria-label={`${fans ? 'Fans’' : 'Your'} team ranking by grade beside the real constructors’ standings`}>
    <text x="6" y="10" className={styles.axis}>{fans ? 'FANS' : 'YOU'}</text><text x="314" y="10" textAnchor="end" className={styles.axis}>STANDINGS</text>
    {ranked.map((t, i) => { const j = standings.find(s => s.team === t)!.position - 1, on = t === highlight; return <g key={t} data-on={on}>
      <line x1="112" y1={y(i) + 4} x2="208" y2={y(j) + 4} />
      <text x="106" y={y(i) + 8} textAnchor="end">{t} {letter(grades[t] ?? 0)}</text>
      <text x="214" y={y(j) + 8}>P{j + 1} {t}</text></g> })}
  </svg>
}

/** The race's circuit, drawn from our own outline data. Nothing is drawn for a track we have no outline for. */
export function Track({ circuit, className }: { circuit?: string; className?: string }) {
  const c = circuit ? CIRCUITS.find(x => x.name === circuitOutlineName(circuit)) : undefined
  if (!c) return null
  return <svg className={className ?? styles.track} viewBox={`0 0 ${c.vw} ${c.vh}`} aria-hidden="true"><path d={c.d} fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinejoin="round" strokeLinecap="round" /></svg>
}

/** A shared-link card: the publisher's preview image, site and title, opening their page. */
export function Preview({ url, preview }: { url: string; preview?: LinkPreview }) {
  if (!preview) return null
  return <a className={styles.preview} href={url} target="_blank" rel="noopener noreferrer">
    {/* eslint-disable-next-line @next/next/no-img-element -- the publisher's own link-preview image, shown as a link to their page */}
    <img src={preview.image} alt="" loading="lazy" referrerPolicy="no-referrer" width={1200} height={675} />
    <span><small>{preview.site}</small><b>{preview.title}</b></span>
  </a>
}
