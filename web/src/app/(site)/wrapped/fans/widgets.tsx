'use client'
import { useEffect, useId, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Check, Minus, Plus, X } from 'lucide-react'
import { isNight, localHour, letter, type CalendarRound, type FanRace } from '@/lib/fan-wrapped'
import { surname } from '@/lib/wrapped'
import styles from './fan.module.css'

export type Option = { id: string; label: string; sub?: string }

/** Tap an option to fill the next free step; tap a filled step to clear it. No drag needed. */
export function PodiumPicker({ options, value, onChange, label }: { options: Option[]; value: string[]; onChange: (v: string[]) => void; label: string }) {
  const place = (id: string) => {
    if (value.includes(id)) return onChange(value.filter(v => v !== id))
    if (value.length < 3) onChange([...value, id])
  }
  return <div className={styles.podiumPicker}>
    <ol className={styles.podiumSteps} aria-label={label + ': your podium'}>
      {[1, 0, 2].map(i => { const id = value[i], o = options.find(x => x.id === id); return <li key={i} data-step={i + 1}>
        {o ? <button type="button" onClick={() => onChange(value.filter(v => v !== id))} aria-label={`P${i + 1}: ${o.label}. Remove`}><b>{o.label}</b><X size={13} /></button> : <span>P{i + 1}</span>}
        <i>{i + 1}</i></li> })}
    </ol>
    <div className={styles.chips} role="group" aria-label={label + ': choose three, in order'}>
      {options.map(o => { const at = value.indexOf(o.id); return <button type="button" key={o.id} aria-pressed={at >= 0} disabled={at < 0 && value.length >= 3} onClick={() => place(o.id)}>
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

/** 8 → 4 → 2 → 1: tap the better of each pair. */
export function Bracket({ items, render, onDone }: { items: Option[]; render?: (o: Option) => ReactNode; onDone: (winner: string, path: string[]) => void }) {
  const [round, setRound] = useState(items), [next, setNext] = useState<Option[]>([]), [path, setPath] = useState<string[]>([])
  const pair = round.slice(next.length * 2, next.length * 2 + 2)
  const stage = round.length === 8 ? 'Quarter-final' : round.length === 4 ? 'Semi-final' : 'Final'
  function pick(o: Option) {
    const advanced = [...next, o], trail = [...path, o.id]
    if (advanced.length * 2 < round.length) { setNext(advanced); setPath(trail); return }
    if (advanced.length === 1) return onDone(o.id, trail)
    setRound(advanced); setNext([]); setPath(trail)
  }
  if (pair.length < 2) return null
  return <div className={styles.bracket} aria-live="polite">
    <p className={styles.eyebrow}>{stage} · {next.length + 1} of {round.length / 2}</p>
    {pair.map((o, i) => <button type="button" key={o.id} onClick={() => pick(o)}>{render ? render(o) : o.label}{i === 0 && <span className={styles.versus}>vs</span>}</button>)}
  </div>
}

/** 24-hour dial: every race start in the fan's time zone; night starts ring like alarms. */
export function Dial({ calendar, tz }: { calendar: CalendarRound[]; tz: string }) {
  const r = 92, c = 120
  const pos = (h: number, rr = r) => { const a = h / 24 * Math.PI * 2 - Math.PI / 2; return [c + Math.cos(a) * rr, c + Math.sin(a) * rr] }
  const night = (h: number) => isNight(h)
  return <svg className={styles.dial} viewBox="0 0 240 240" role="img" aria-label={`Race start times in ${tz}: ${calendar.filter(x => night(localHour(x.start, tz))).length} between 11 pm and 6 am`}>
    <path d={`M ${pos(23)[0]} ${pos(23)[1]} A ${r} ${r} 0 0 1 ${pos(6)[0]} ${pos(6)[1]}`} className={styles.nightArc} />
    <circle cx={c} cy={c} r={r} className={styles.dialRing} />
    {[0, 6, 12, 18].map(h => { const [x, y] = pos(h, r - 18); return <text key={h} x={x} y={y + 4} textAnchor="middle">{String(h).padStart(2, '0')}</text> })}
    {calendar.map((race, i) => { const h = localHour(race.start, tz), [x, y] = pos(h, r + (i % 2 ? 9 : 0)); return <circle key={race.round} cx={x} cy={y} r={night(h) ? 6 : 4} className={night(h) ? styles.alarm : styles.start}><title>{race.name}</title></circle> })}
  </svg>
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

/** Keep or skip each card: swipe right or left, tap the buttons, or use the arrow keys. */
export function SwipeDeck({ items, render, onDone }: { items: Option[]; render: (o: Option) => ReactNode; onDone: (keep: string[], skip: string[]) => void }) {
  const reduced = useReducedMotion()
  const [i, setI] = useState(0), [keep, setKeep] = useState<string[]>([]), [skip, setSkip] = useState<string[]>([]), [dir, setDir] = useState(0)
  const card = items[i]
  function choose(k: boolean) {
    if (!card) return
    const nk = k ? [...keep, card.id] : keep, ns = k ? skip : [...skip, card.id]
    setDir(k ? 1 : -1); setKeep(nk); setSkip(ns); setI(i + 1)
    if (i + 1 >= items.length) onDone(nk, ns)
  }
  if (!card) return null
  return <div className={styles.deck} onKeyDown={e => { if (e.key === 'ArrowRight') choose(true); if (e.key === 'ArrowLeft') choose(false) }}>
    <p className={styles.eyebrow}>{i + 1} of {items.length} · kept {keep.length}</p>
    <div className={styles.deckStage}>
      <AnimatePresence initial={false} custom={dir}>
        <motion.article key={card.id} className={styles.swipeCard} drag={reduced ? false : 'x'} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.7}
          onDragEnd={(_, info) => { if (info.offset.x > 90) choose(true); else if (info.offset.x < -90) choose(false) }}
          initial={reduced ? false : { opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1, x: 0, rotate: 0 }}
          exit={reduced ? { opacity: 0 } : { x: dir * 320, rotate: dir * 12, opacity: 0, transition: { duration: 0.22 } }}
          aria-live="polite">{render(card)}</motion.article>
      </AnimatePresence>
    </div>
    <div className={styles.luckButtons}>
      <button type="button" onClick={() => choose(false)} aria-label={`Pass: ${card.label}`}><X size={16} /> Pass</button>
      <button type="button" onClick={() => choose(true)} aria-label={`Keep: ${card.label}`}><Check size={16} /> Keep</button>
    </div>
  </div>
}
