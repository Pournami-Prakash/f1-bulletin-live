'use client'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, ArrowUpRight, Download, RotateCcw, Share2, Trash2 } from 'lucide-react'
import {
  alarms, biggestDisagreement, bracketDraw, duoFact, fanShare, fanTypes, hoursComparison, hoursWatched, letter, luckMarkers, luckVerdict,
  LIFE_DECK, MIN_VOTES, radioDraw, momentNumber, momentText, oddsVerdict, RELATIONSHIPS, SHORTLIST_MIN, SLOTS, standingsGrade,
  type Answers, type FanProps, type FanResults, type FanTypeKey, type FanTypeResult, type Luck, type Sessions,
} from '@/lib/fan-wrapped'
import { ordinal, percent, surname, teamColor } from '@/lib/wrapped'
import { Bracket, Choice, Dial, PodiumPicker, Replay, Slope, Stepper, SwipeDeck, type Option } from './widgets'
import { drawFanPoster, savePoster } from './fanPoster'
import styles from './fan.module.css'

const STORE = 'f1b-fan-wrapped-2026'
type Saved = { id: string; answers: Answers; step: number; locked: string[] }
const LAP_NAMES = ['', 'Your weekends', 'Your podiums', 'The racing', 'Off the track', 'The verdicts', 'The people']
const TYPE_COLORS: Partial<Record<FanTypeKey, string>> = { prophet: '#c6b5f1', chaos: '#ff8000', owl: '#3671c6', heart: '#ff87bc', analyst: '#27f4d2', optimist: '#dfff58', tough: '#b6babd', neutral: '#f4f3ef', underdog: '#64c4ff' }
type Screen = { id: string; lap: number; title: string; play: ReactNode; ready: boolean; reveal: () => ReactNode; skip?: boolean }

function load(): Saved {
  try { const s = JSON.parse(localStorage.getItem(STORE) ?? ''); if (s?.id) return s } catch { /* first visit */ }
  return { id: crypto.randomUUID(), answers: {}, step: 0, locked: [] }
}

export default function FanWrapped(p: FanProps) {
  const [state, setState] = useState<Saved | null>(null)
  const [results, setResults] = useState<FanResults | null | 'closed'>(null)
  const [message, setMessage] = useState('')
  const saveTimer = useRef<number | undefined>(undefined)
  useEffect(() => { setState(load()); fetch('/api/wrapped/fans').then(r => r.json()).then(j => setResults(j.available ? j.data : 'closed')).catch(() => setResults('closed')) }, [])
  useEffect(() => {
    if (!state) return
    localStorage.setItem(STORE, JSON.stringify(state))
    if (!state.locked.length) return
    window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(() => { fetch('/api/wrapped/fans', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: state.id, answers: state.answers }) }).catch(() => {}) }, 800)
  }, [state])

  const driver = useMemo(() => new Map(p.drivers.map(d => [d.code, d])), [p.drivers])
  const name = (c: string) => driver.get(c)?.name ?? c
  const race = (r: number | string) => p.raceNames[Number(r)] ?? `Round ${r}`
  const a = state?.answers ?? {}
  const set = (patch: Partial<Answers>) => setState(s => s && { ...s, answers: { ...s.answers, ...patch } })
  const tz = a.tz ?? (typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'UTC')
  const sessions: Sessions = a.sessions ?? { practice: false, qualifying: true, sprint: false, race: true }
  const weekends = a.weekends ?? p.calendar.length
  const p1Team = driver.get(a.driverPodium?.[0] ?? '')?.team
  const color = p1Team ? teamColor(p1Team) : '#e10600'
  const open = results && results !== 'closed' && results.total >= MIN_VOTES ? results : null
  const early = results && results !== 'closed' ? `Early results: ${results.total.toLocaleString('en-GB')} ${results.total === 1 ? 'fan' : 'fans'} so far. Fan percentages appear at ${MIN_VOTES}.` : 'Fan results open soon. Your answers will count.'
  const share = (q: string, k: string) => open ? fanShare(open.counts[q]?.[k] ?? 0, Object.values(open.counts[q] ?? {}).reduce((x, y) => x + y, 0)) : null

  const driverOptions: Option[] = p.drivers.map(d => ({ id: d.code, label: surname(d.name), sub: d.team }))
  const teamOptions: Option[] = p.teams.map(t => ({ id: t, label: t }))
  const raced = p.calendar.filter(c => p.season.races[c.round])
  const moments = useMemo(() => seeded(bracketDraw(p.season.moments)).map(m => ({ id: m.id, label: momentText(m, name, race(m.round)), sub: momentNumber(m) })), [p.season.moments]) // eslint-disable-line react-hooks/exhaustive-deps
  const shocks = useMemo(() => p.drivers.flatMap(d => d.shocks).sort((x, y) => x.probability - y.probability).slice(0, 8), [p.drivers])
  const standings = p.season.team_standings
  const seed = state?.id ?? ''
  const radio = useMemo(() => shuffle(radioDraw(shuffle(p.shortlists?.radio ?? [], seed)), seed + 'b').map(r => ({ id: r.id, label: r.text, sub: `${r.speaker ?? r.drivers.map(name).join(' & ')} · ${r.round ? race(r.round) : ''}`, source: r.source })), [p.shortlists, seed]) // eslint-disable-line react-hooks/exhaustive-deps
  const life = useMemo(() => shuffle(p.shortlists?.life ?? [], seed).slice(0, LIFE_DECK).map(l => ({ id: l.id, label: l.text, sub: l.date ? new Date(l.date + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) : '', source: l.source })), [p.shortlists, seed])
  const hours = hoursWatched(sessions, weekends, p.calendar, p.season.races)

  const screens: Screen[] = [
    { id: 'weekend', lap: 1, title: 'Build your race weekend', ready: sessions.race || sessions.qualifying || sessions.practice || sessions.sprint,
      play: <>
        <div className={styles.chips} role="group" aria-label="Sessions you watch">{(['practice', 'qualifying', 'sprint', 'race'] as const).map(k => <button type="button" key={k} aria-pressed={sessions[k]} onClick={() => set({ sessions: { ...sessions, [k]: !sessions[k] } })}>{k[0].toUpperCase() + k.slice(1)}</button>)}</div>
        <Stepper label="Weekends you watched" value={weekends} min={0} max={p.calendar.length} onChange={v => set({ weekends: v })} format={v => `${v} of ${p.calendar.length}`} />
        <Choice label="Live or later?" value={a.live === false ? 'later' : 'live'} onChange={v => set({ live: v === 'live' })} options={[{ id: 'live', label: 'Mostly live' }, { id: 'later', label: 'Mostly catch-up' }]} />
        <p className={styles.counter} aria-live="polite"><strong>About {hours} hours</strong>{hoursComparison(hours)}</p>
      </>,
      reveal: () => <p className={styles.reveal}>About <strong>{hours} hours</strong> of F1 this year. {hoursComparison(hours)}</p> },
    { id: 'clock', lap: 1, title: 'Where do you watch from?', ready: true,
      play: <>
        <label className={styles.select}>Your time zone<select value={tz} onChange={e => set({ tz: e.target.value })}>{zones(tz).map(z => <option key={z}>{z}</option>)}</select></label>
        <Dial calendar={p.calendar} tz={tz} />
      </>,
      reveal: () => { const n = alarms(p.calendar, tz); return <><Dial calendar={p.calendar} tz={tz} /><p className={styles.reveal}>{n ? <><strong>{n} {n === 1 ? 'alarm' : 'alarms'}</strong> between 11 pm and 6 am. {n >= 5 ? 'Your alarm deserves a podium.' : 'Your sleep mostly survived.'}</> : <>Every race at a civilised hour. Lucky you.</>}</p></> } },

    { id: 'drivers', lap: 2, title: 'Driver of the year', ready: (a.driverPodium?.length ?? 0) === 3,
      play: <PodiumPicker label="Driver of the year" options={driverOptions} value={a.driverPodium ?? []} onChange={v => set({ driverPodium: v })} />,
      reveal: () => { const top = driver.get(a.driverPodium![0])!, pct = share('driverP1', top.code); return <>
        <FansPodium title="Your podium" rows={a.driverPodium!.map(c => ({ label: surname(name(c)) }))} />
        <p className={styles.reveal}>{surname(top.name)}’s season in one line: <strong>{top.hook}</strong>.</p>
        <p className={styles.versusFans}>{pct !== null ? `You and ${pct}% of fans put ${surname(top.name)} on top.` : early}</p>
        {open && <FansPodium title="The Fans’ Championship" rows={open.tables.drivers.slice(0, 3).map(r => ({ label: surname(name(r.id)), points: r.points }))} />}
        <Link className={styles.action} href={`/wrapped/${top.slug}`}>Open {surname(top.name)}’s Wrapped <ArrowUpRight size={15} /></Link></> } },
    { id: 'tip', lap: 2, title: 'Before the season, who did you back?', ready: !!a.tip?.driver,
      play: <>
        <label className={styles.select}>Your pre-season pick<select value={a.tip?.driver ?? ''} onChange={e => set({ tip: { driver: e.target.value, guess: a.tip?.guess ?? 1 } })}><option value="" disabled>Choose a driver</option>{p.drivers.map(d => <option key={d.code} value={d.code}>{d.name}</option>)}</select></label>
        {a.tip?.driver && <Stepper label="Where did they finish?" value={a.tip.guess} min={1} max={p.drivers.length} onChange={v => set({ tip: { ...a.tip!, guess: v } })} format={ordinal} />}
      </>,
      reveal: () => { const d = driver.get(a.tip!.driver)!, off = Math.abs(d.position - a.tip!.guess); return <p className={styles.reveal}>{surname(d.name)} finished <strong>{ordinal(d.position)}</strong>. {off === 0 ? 'You called it.' : off <= 2 ? `Off by ${off}. Close.` : `Off by ${off}. Bold, though.`}</p> } },
    { id: 'teams', lap: 2, title: 'Team of the year', ready: (a.teamPodium?.length ?? 0) === 3,
      play: <PodiumPicker label="Team of the year" options={teamOptions} value={a.teamPodium ?? []} onChange={v => set({ teamPodium: v })} />,
      reveal: () => <>
        <FansPodium title="Your podium" rows={a.teamPodium!.map(t => ({ label: t }))} />
        <FansPodium title="The constructors’ standings" rows={standings.slice(0, 3).map(s => ({ label: s.team, points: s.points }))} />
        <p className={styles.versusFans}>{open ? '' : early}</p>
        {open && <FansPodium title="The fans’ team podium" rows={open.tables.teams.slice(0, 3).map(r => ({ label: r.id, points: r.points }))} />}</> },

    { id: 'races', lap: 3, title: 'Race of the year', ready: (a.racePodium?.length ?? 0) === 3,
      play: <PodiumPicker label="Race of the year" options={raced.map(c => ({ id: String(c.round), label: c.name.replace(/ Grand Prix$/, ''), sub: `Round ${c.round}` }))} value={(a.racePodium ?? []).map(String)} onChange={v => set({ racePodium: v.map(Number) })} />,
      reveal: () => { const r = a.racePodium![0]; return <>
        <p className={styles.reveal}>Your race of the year: <strong>{race(r)}</strong>. Here’s how the front ran.</p>
        <Replay race={p.season.races[r]} names={name} />
        {open ? <FansPodium title="The fans’ races of the year" rows={open.tables.races.slice(0, 3).map(x => ({ label: race(x.id), points: x.points }))} /> : <p className={styles.versusFans}>{early}</p>}</> } },
    { id: 'moment', lap: 3, title: 'Best race moment', ready: !!a.moment, skip: moments.length < 8,
      play: <Bracket items={moments} render={o => <><span>{o.label}</span><b>{o.sub}</b></>} onDone={(winner, path) => setState(s => s && { ...s, answers: { ...s.answers, moment: winner, bracket: path }, locked: [...s.locked.filter(i => i !== 'moment'), 'moment'] })} />,
      reveal: () => { const m = moments.find(x => x.id === a.moment)!, pct = share('moment', m.id); return <>
        <p className={styles.reveal}><strong>{m.sub}</strong> {m.label}</p>
        <p className={styles.versusFans}>{pct !== null ? `${pct}% of fans crowned the same moment.` : early}</p></> } },
    { id: 'shock', lap: 3, title: 'Most unexpected moment', ready: !!a.shock, skip: shocks.length === 0,
      play: <>
        <Choice label="Pick the shock" value={a.shock?.id} onChange={id => set({ shock: { id, guess: a.shock?.guess ?? 30 } })} options={shocks.map(s => ({ id: s.id, label: `${surname(name(s.driver))} ${s.outcome === 'win' ? 'wins' : 'on the podium'}`, sub: race(s.round) }))} />
        {a.shock && <Stepper label="What chance did our model give it?" value={a.shock.guess} min={0} max={100} onChange={v => set({ shock: { ...a.shock!, guess: v } })} format={v => v + '%'} />}
      </>,
      reveal: () => { const s = shocks.find(x => x.id === a.shock!.id)!; return <>
        <p className={styles.bigNumber}>{percent(s.probability)}</p>
        <p className={styles.reveal}>{oddsVerdict(a.shock!.guess, s)}</p>
        <p className={styles.small}>{s.voice === 'replay' ? 'A replay of our model that saw the real starting grid, not a forecast published before the race.' : s.voice === 'published' ? 'Published on F1 Bulletin before the race. Our bad.' : 'Recorded by our model before the race.'}</p></> } },

    { id: 'radio', lap: 4, title: 'Best radio message', ready: !!a.radio, skip: radio.length < SHORTLIST_MIN.radio,
      play: <Bracket items={radio} render={o => <span className={styles.quote}><q>{o.label}</q><small>{o.sub}</small></span>} onDone={(winner, path) => setState(s => s && { ...s, answers: { ...s.answers, radio: winner, radioBracket: path }, locked: [...s.locked.filter(i => i !== 'radio'), 'radio'] })} />,
      reveal: () => { const r = radio.find(x => x.id === a.radio); if (!r) return null; const pct = share('radio', r.id); return <>
        <p className={styles.reveal}><q>{r.label}</q></p>
        <p className={styles.small}>{r.sub}{r.source.startsWith('http') && <> · <a className={styles.sourceLink} href={r.source} target="_blank" rel="noreferrer">source</a></>}</p>
        <p className={styles.versusFans}>{pct !== null ? `${pct}% of fans picked the same message.` : early}</p></> } },
    { id: 'life', lap: 4, title: 'Off-track moments: keep or pass?', ready: !!a.lifeKeep || !!a.lifeSkip, skip: life.length < SHORTLIST_MIN.life,
      play: <SwipeDeck items={life} render={o => <><small>{o.sub}</small><p>{o.label}</p></>} onDone={(keep, skip) => setState(s => s && { ...s, answers: { ...s.answers, lifeKeep: keep, lifeSkip: skip }, locked: [...s.locked.filter(i => i !== 'life'), 'life'] })} />,
      reveal: () => { const kept = new Set(a.lifeKeep ?? []), seen = life.filter(l => kept.has(l.id) || a.lifeSkip?.includes(l.id)); return <>
        <p className={styles.reveal}>You kept <strong>{kept.size} of {seen.length}</strong>. {kept.size >= seen.length * 0.7 ? 'Big heart.' : kept.size <= seen.length * 0.3 ? 'Here for the racing, mostly.' : 'A fair judge.'}</p>
        <ul className={styles.keptList}>{seen.map(l => { const pct = open ? fanShare(open.counts.lifeKeep?.[l.id] ?? 0, open.counts.lifeSeen?.[l.id] ?? 0) : null; return <li key={l.id} data-kept={kept.has(l.id)}>
          <span>{kept.has(l.id) ? '✓ ' : ''}{l.label}{l.source.startsWith('http') && <> <a className={styles.sourceLink} href={l.source} target="_blank" rel="noreferrer">source</a></>}</span>{pct !== null && <b>{pct}%</b>}</li> })}</ul>
        <p className={styles.versusFans}>{open ? 'The percentage is the share of fans who kept each moment.' : early}</p></> } },
    { id: 'social', lap: 4, title: 'Best social media team', ready: !!a.social,
      play: <Choice label="Best social media team" value={a.social} onChange={v => set({ social: v })} options={teamOptions} />,
      reveal: () => <><p className={styles.reveal}>You picked <strong>{a.social}</strong>. No data can settle this one. Only fans can.</p>
        {open ? <Bars rows={Object.entries(open.counts.social ?? {}).sort((x, y) => y[1] - x[1]).map(([k, n]) => ({ label: k, value: n, mine: k === a.social }))} /> : <p className={styles.versusFans}>{early}</p>}</> },

    { id: 'luck', lap: 5, title: 'Who was lucky? Who wasn’t?', ready: Object.keys(a.luck ?? {}).length > 0,
      play: <LuckPicker options={driverOptions} value={a.luck ?? {}} onChange={v => set({ luck: v })} />,
      reveal: () => { const marks = luckMarkers(p.drivers, p.season.safety_car_gains); return <ul className={styles.luckList}>
        {Object.entries(a.luck!).map(([c, l]) => { const d = driver.get(c)!, g = p.season.safety_car_gains[c] ?? 0; return <li key={c}>
          <div className={styles.luckScale} aria-hidden="true"><span>Lucky</span><i style={{ left: `${50 - marks[c] * 45}%` }} data-kind="data" /><i style={{ left: l === 'lucky' ? '8%' : '92%' }} data-kind="you" /><span>Unlucky</span></div>
          <strong>{luckVerdict(l, marks[c], surname(d.name))}</strong>
          <small>{g >= 0 ? '+' : ''}{g} places across Safety Cars · {d.lost_points} points lost to retirements while in the points, if they’d held position</small></li> })}
      </ul> } },
    { id: 'grades', lap: 5, title: 'Grade every team', ready: Object.keys(a.grades ?? {}).length >= p.teams.length,
      play: <div className={styles.grades}>{p.teams.map(t => { const g = a.grades?.[t] ?? 5; return <Stepper key={t} label={t} value={g} min={1} max={10} onChange={v => set({ grades: { ...Object.fromEntries(p.teams.map(x => [x, a.grades?.[x] ?? 5])), [t]: v } })} format={v => `${v} · ${letter(v)}`} /> })}</div>,
      reveal: () => { const worst = biggestDisagreement(a.grades!, standings); return <GradeReveal grades={a.grades!} fans={open?.grades} standings={standings} line={worst?.line} highlight={worst?.team} /> } },

    { id: 'status', lap: 6, title: 'Relationship status', ready: !!a.relF1 && !!a.relTeam?.status,
      play: <>
        <p className={styles.small}>With F1:</p>
        <Choice label="Relationship status with F1" value={a.relF1} onChange={v => set({ relF1: v })} options={RELATIONSHIPS.map(r => ({ id: r, label: r }))} />
        <label className={styles.select}>With your team<select value={a.relTeam?.team ?? driver.get(a.driverPodium?.[0] ?? '')?.team ?? p.teams[0]} onChange={e => set({ relTeam: { team: e.target.value, status: a.relTeam?.status ?? '' } })}>{p.teams.map(t => <option key={t}>{t}</option>)}</select></label>
        <Choice label="Relationship status with your team" value={a.relTeam?.status} onChange={v => set({ relTeam: { team: a.relTeam?.team ?? driver.get(a.driverPodium?.[0] ?? '')?.team ?? p.teams[0], status: v } })} options={RELATIONSHIPS.map(r => ({ id: r, label: r }))} />
      </>,
      reveal: () => { const pct = share('relF1', a.relF1!); return <>
        <p className={styles.reveal}>F1: <strong>{a.relF1}</strong>. {a.relTeam!.team}: <strong>{a.relTeam!.status.toLowerCase()}</strong>{a.relTeam!.status === 'It’s complicated' ? ' (again).' : '.'}</p>
        <p className={styles.versusFans}>{pct !== null ? `${pct}% of fans feel the same about F1.` : early}</p></> } },
    { id: 'slots', lap: 6, title: 'Who would you take…', ready: SLOTS.every(([k]) => a.slots?.[k]),
      play: <div className={styles.slots}>{SLOTS.map(([k, label]) => <label key={k} className={styles.select}>{label}<select value={a.slots?.[k] ?? ''} onChange={e => set({ slots: { ...a.slots, [k]: e.target.value } })}><option value="" disabled>Choose a driver</option>{p.drivers.map(d => <option key={d.code} value={d.code}>{d.name}</option>)}</select></label>)}</div>,
      reveal: () => <ul className={styles.plainList}>{SLOTS.map(([k, label]) => { const fav = open ? Object.entries(open.counts['slot:' + k] ?? {}).sort((x, y) => y[1] - x[1])[0]?.[0] : undefined; return <li key={k}><b>{label}</b> You: {surname(name(a.slots![k]))}{fav ? ` · Fans: ${surname(name(fav))}` : ''}</li> })}{!open && <li className={styles.versusFans}>{early}</li>}</ul> },
    { id: 'duo', lap: 6, title: 'Your top duo', ready: (a.duo?.length ?? 0) === 2 && a.duo![0] !== a.duo![1],
      play: <div className={styles.slots}>{[0, 1].map(i => <label key={i} className={styles.select}>{i ? 'And' : 'Driver'}<select value={a.duo?.[i] ?? ''} onChange={e => { const duo = [...(a.duo ?? ['', ''])]; duo[i] = e.target.value; set({ duo }) }}><option value="" disabled>Choose a driver</option>{p.drivers.map(d => <option key={d.code} value={d.code}>{d.name}</option>)}</select></label>)}</div>,
      reveal: () => { const [x, y] = a.duo!.map(c => driver.get(c)!); const fav = open ? Object.entries(open.counts.duo ?? {}).sort((m, n) => n[1] - m[1])[0]?.[0] : undefined; return <>
        <p className={styles.reveal}>{duoFact(x, y, p.season.pair_laps)}</p>
        <p className={styles.versusFans}>{fav ? `The fans’ #1 duo: ${fav.split('|').map(c => surname(name(c))).join(' and ')}.` : early}</p></> } },
  ].filter(s => !s.skip)

  if (!state) return <main id="main-content" className={styles.shell} />
  const step = Math.min(state.step, screens.length + 1)
  const go = (n: number) => { setState(s => s && { ...s, step: Math.max(0, Math.min(screens.length + 1, n)) }); window.scrollTo({ top: 0 }) }
  const lock = (id: string) => setState(s => s && { ...s, locked: s.locked.includes(id) ? s.locked : [...s.locked, id] })

  let body: ReactNode
  if (step === 0) body = <section className={`${styles.card} ${styles.intro}`}>
    <p className={styles.eyebrow}>F1 BULLETIN · FAN WRAPPED 2026</p>
    <h1 className={styles.title}>Your 2026,<br />according to you.</h1>
    <ol className={styles.lapList} aria-label="The six laps">{LAP_NAMES.slice(1).map((n, i) => <li key={n}><b>{i + 1}</b>{n}</li>)}</ol>
    <p className={styles.lede}>Six laps of play. Build your podiums, guess the odds, grade every team. Every answer is met by what fans said and what the race data says. About four minutes.</p>
    <button type="button" className={styles.primary} onClick={() => go(1)}>Lights out <ArrowRight size={18} /></button>
    <p className={styles.small}>Your answers are anonymous and counted in the fan results. Nothing about you is stored except your picks. You can delete them at the end.</p>
  </section>
  else if (step <= screens.length) {
    const s = screens[step - 1], locked = state.locked.includes(s.id)
    body = <section className={styles.card} aria-labelledby={'q-' + s.id}>
      <p className={styles.lapBand}><b>{s.lap}</b><span>LAP {s.lap} OF 6<br /><strong>{LAP_NAMES[s.lap]}</strong></span></p>
      <h2 id={'q-' + s.id} className={styles.question}>{s.title}</h2>
      {!locked ? s.play : <div className={styles.revealBox} aria-live="polite">{s.reveal()}</div>}
      <div className={styles.transport}>
        <button type="button" className={styles.icon} aria-label="Back" onClick={() => go(step - 1)}><ArrowLeft size={18} /></button>
        {locked ? <>
          <button type="button" className={styles.ghost} onClick={() => setState(x => x && { ...x, locked: x.locked.filter(i => i !== s.id) })}>Change answer</button>
          <button type="button" className={styles.primary} onClick={() => go(step + 1)}>Next <ArrowRight size={18} /></button></>
          : <>
          <button type="button" className={styles.ghost} onClick={() => go(step + 1)}>Skip</button>
          <button type="button" className={styles.primary} disabled={!s.ready} onClick={() => lock(s.id)}>Lock it in</button></>}
      </div>
    </section>
  } else {
    const [main, dash] = fanTypes(a, p), top = driver.get(a.driverPodium?.[0] ?? '')
    const typeColor = TYPE_COLORS[main.key] ?? color
    body = <FanTypeReveal main={main} dash={dash} typeColor={typeColor} poster={() => drawFanPoster({ answers: a, main, dash, hours, names: name, race, color: typeColor })}>
      <div className={styles.endActions}>
        <button type="button" className={styles.ghost} onClick={async () => { const text = `I’m ${main.title} with a dash of ${dash.title}. What kind of F1 fan are you?`; const url = location.origin + '/wrapped/fans'; try { if (navigator.share) await navigator.share({ title: 'Fan Wrapped 2026', text, url }); else { await navigator.clipboard.writeText(text + ' ' + url); setMessage('Copied. Paste it anywhere.') } } catch { /* share closed */ } }}><Share2 size={16} /> Share</button>
        {top && <Link className={styles.action} href={`/wrapped/${top.slug}`}>{surname(top.name)}’s Wrapped <ArrowUpRight size={15} /></Link>}
      </div>
      <p className={styles.small} role="status">{message}</p>
      <div className={styles.transport}>
        <button type="button" className={styles.ghost} onClick={() => go(1)}><RotateCcw size={15} /> Play again</button>
        <button type="button" className={styles.ghost} onClick={async () => { await fetch('/api/wrapped/fans', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: state.id }) }).catch(() => {}); localStorage.removeItem(STORE); setState({ id: crypto.randomUUID(), answers: {}, step: 0, locked: [] }); setMessage('') }}><Trash2 size={15} /> Delete my answers</button>
      </div>
    </FanTypeReveal>
  }

  return <main id="main-content" className={styles.shell} style={{ '--team': color } as CSSProperties}>
    <header className={styles.header}><Link href="/wrapped" className={styles.back}><ArrowLeft size={16} /> Driver Wrapped</Link><span>FAN WRAPPED ’26</span></header>
    {step > 0 && step <= screens.length && <div className={styles.laps} aria-hidden="true">{screens.map((s, i) => <i key={s.id} data-done={state.locked.includes(s.id)} data-current={i === step - 1} />)}</div>}
    {body}
  </main>
}

/** Classic seeding: the two strongest moments can only meet in the final. */
function seeded<T>(items: T[]) {
  return items.length === 8 ? [0, 7, 3, 4, 1, 6, 2, 5].map(i => items[i]) : items
}

/** The same order for one player on every visit, a different order for each player. */
function shuffle<T extends { id: string }>(items: T[], seed: string) {
  const h = (t: string) => { let x = 2166136261; for (const c of t) x = Math.imul(x ^ c.charCodeAt(0), 16777619); return x >>> 0 }
  return [...items].sort((x, y) => h(seed + x.id) - h(seed + y.id))
}

function zones(current: string) {
  const all = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [current]
  return all.includes(current) ? all : [current, ...all]
}

function FansPodium({ title, rows }: { title: string; rows: { label: string; points?: number }[] }) {
  return <figure className={styles.fansPodium}><figcaption>{title}</figcaption><ol>{rows.map((r, i) => <li key={r.label}><b>P{i + 1}</b>{r.label}{r.points !== undefined && <small>{Math.round(r.points).toLocaleString('en-GB')} pts</small>}</li>)}</ol></figure>
}

function Bars({ rows }: { rows: { label: string; value: number; mine: boolean }[] }) {
  const max = Math.max(...rows.map(r => r.value), 1)
  return <ul className={styles.bars}>{rows.map(r => <li key={r.label} data-mine={r.mine}><span>{r.label}</span><i style={{ width: r.value / max * 100 + '%' }} /><b>{r.value}</b></li>)}</ul>
}

function LuckPicker({ options, value, onChange }: { options: Option[]; value: Record<string, Luck>; onChange: (v: Record<string, Luck>) => void }) {
  const [pick, setPick] = useState('')
  const add = (l: Luck) => { if (pick && Object.keys(value).length < 5) { onChange({ ...value, [pick]: l }); setPick('') } }
  return <div className={styles.luckPicker}>
    <p className={styles.small}>Up to 5 drivers. Choose one, then put them on the scale.</p>
    <label className={styles.select}>Driver<select value={pick} onChange={e => setPick(e.target.value)}><option value="" disabled>Choose a driver</option>{options.filter(o => !value[o.id]).map(o => <option key={o.id} value={o.id}>{o.label} · {o.sub}</option>)}</select></label>
    <div className={styles.luckButtons}><button type="button" disabled={!pick} onClick={() => add('lucky')}>← Lucky</button><button type="button" disabled={!pick} onClick={() => add('unlucky')}>Unlucky →</button></div>
    <ul className={styles.plainList}>{Object.entries(value).map(([c, l]) => <li key={c}><b>{options.find(o => o.id === c)?.label}</b> {l}<button type="button" className={styles.linkButton} onClick={() => { const v = { ...value }; delete v[c]; onChange(v) }}>Remove</button></li>)}</ul>
  </div>
}

function GradeReveal({ grades, fans, standings, line, highlight }: { grades: Record<string, number>; fans?: Record<string, number>; standings: { team: string; position: number }[]; line?: string; highlight?: string }) {
  const [view, setView] = useState<'you' | 'fans'>('you'), shown = view === 'fans' && fans ? fans : grades
  const avg = Object.entries(grades).reduce((s, [t, g]) => s + g - standingsGrade(standings.find(x => x.team === t)?.position ?? 6, standings.length), 0) / Math.max(Object.keys(grades).length, 1)
  return <>
    <p className={styles.reveal}>{line ?? 'Your grades line up with the standings. Fair judge.'}</p>
    {fans && <Choice label="Whose grades" value={view} onChange={v => setView(v as 'you' | 'fans')} options={[{ id: 'you', label: 'Your grades' }, { id: 'fans', label: 'Fans’ average' }]} />}
    <Slope grades={shown} standings={standings} highlight={view === 'you' ? highlight : undefined} />
    <p className={styles.small}>On average you graded {Math.abs(avg).toFixed(1)} {avg >= 0 ? 'above' : 'below'} what the standings would give.</p>
  </>
}

const noMotion = (cb: () => void) => { const m = window.matchMedia('(prefers-reduced-motion: reduce)'); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb) }

/** The chequered flag: a short build-up, then the fan type in its own colour, with the poster shown before it is saved. */
function FanTypeReveal({ main, dash, typeColor, poster, children }: { main: FanTypeResult; dash: FanTypeResult; typeColor: string; poster: () => Promise<string>; children: ReactNode }) {
  const reduced = useSyncExternalStore(noMotion, () => window.matchMedia('(prefers-reduced-motion: reduce)').matches, () => false)
  const [built, setBuilt] = useState(false)
  const [url, setUrl] = useState<string | null>(null), [failed, setFailed] = useState(false)
  const ready = built || reduced
  useEffect(() => { const t = window.setTimeout(() => setBuilt(true), 1600); return () => window.clearTimeout(t) }, [])
  const key = main.key + dash.key
  useEffect(() => {
    if (!ready) return
    let live = true, made: string | null = null
    poster().then(u => { made = u; if (live) setUrl(u); else URL.revokeObjectURL(u) }).catch(() => { if (live) setFailed(true) })
    return () => { live = false; if (made) URL.revokeObjectURL(made) }
  }, [ready, key]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!ready) return <section className={`${styles.card} ${styles.building}`} aria-live="polite">
    <p className={styles.eyebrow}>THE CHEQUERED FLAG</p>
    <p className={styles.buildingText}>Calculating your fan type…</p>
    <div className={styles.lights} aria-hidden="true">{[0, 1, 2, 3, 4].map(i => <i key={i} style={{ animationDelay: `${i * 0.25}s` }} />)}</div>
  </section>
  return <section className={`${styles.card} ${styles.finish}`} aria-labelledby="fan-type" style={{ '--type': typeColor } as CSSProperties}>
    <div className={styles.typeBlock}>
      <p className={styles.eyebrow}>THE CHEQUERED FLAG · YOUR FAN TYPE</p>
      <h2 id="fan-type" className={styles.title}>{main.title}</h2>
      <p className={styles.lede}>{main.line}</p>
      <p className={styles.dash}>With a dash of <b>{dash.title}</b>.</p>
    </div>
    {main.reasons.length > 0 && <ul className={styles.plainList}>{main.reasons.slice(0, 3).map(r => <li key={r}>{r}</li>)}</ul>}
    <figure className={styles.posterPreview}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a blob URL drawn in the browser */}
      {url ? <img src={url} alt={`Your Fan Wrapped poster: ${main.title}`} width={1080} height={1350} /> : <span>{failed ? 'Couldn’t draw the poster. Please try again later.' : 'Drawing your poster…'}</span>}
      <figcaption><button type="button" className={styles.primary} disabled={!url} onClick={() => url && savePoster(url)}><Download size={16} /> Save my poster</button></figcaption>
    </figure>
    {children}
  </section>
}
