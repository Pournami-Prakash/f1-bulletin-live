'use client'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, ArrowUpRight, Download, RotateCcw, Share2, Trash2 } from 'lucide-react'
import {
  biggestDisagreement, duoFact, fanShare, fanTypes, hoursComparison, hoursWatched, letter,
  LIFE_DECK, MIN_VOTES, radioDraw, oddsVerdict, relationship, SHORTLIST_MIN, SLOTS, standingsGrade,
  type Answers, type FanProps, type FanResults, type FanTypeKey, type FanTypeResult, type Sessions,
} from '@/lib/fan-wrapped'
import { ordinal, percent, surname, teamColor } from '@/lib/wrapped'
import { AlarmClock, Choice, LuckBoard, OddsLadder, PodiumPicker, Replay, Slope, Stepper, type Option } from './widgets'
import { drawFanPoster, savePoster } from './fanPoster'
import styles from './fan.module.css'

const STORE = 'f1b-fan-wrapped-2026'
type Saved = { id: string; answers: Answers; step: number; locked: string[] }
const LAP_NAMES = ['', 'Your weekends', 'Your podiums', 'The racing', 'Off the track', 'The verdicts', 'The people']
const TYPE_COLORS: Partial<Record<FanTypeKey, string>> = { prophet: '#c6b5f1', chaos: '#ff8000', owl: '#3671c6', heart: '#ff87bc', analyst: '#27f4d2', optimist: '#dfff58', tough: '#b6babd', neutral: '#f4f3ef', underdog: '#64c4ff' }
type Screen = { id: string; lap: number; title: string; play: ReactNode; ready: boolean; reveal: () => ReactNode; skip?: boolean; mode?: 'instant' | 'show'; onNext?: () => void }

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
  const moments = p.shortlists?.moments ?? []
  const shocks = useMemo(() => p.drivers.flatMap(d => d.shocks).sort((x, y) => x.probability - y.probability).slice(0, 8), [p.drivers])
  const standings = p.season.team_standings
  const seed = state?.id ?? ''
  const radio = useMemo(() => shuffle(radioDraw(shuffle(p.shortlists?.radio ?? [], seed)), seed + 'b').map(r => { const d = driver.get(r.drivers[0] ?? ''); return { id: r.id, label: r.text, code: r.drivers[0] ?? 'F1', color: d ? teamColor(d.team) : '#e10600', sub: `${r.speaker ?? r.drivers.map(name).join(' & ')}${r.round ? ' · ' + race(r.round) : ''}`, source: r.source } }), [p.shortlists, seed]) // eslint-disable-line react-hooks/exhaustive-deps
  const life = useMemo(() => shuffle(p.shortlists?.life ?? [], seed).slice(0, LIFE_DECK).map(l => ({ id: l.id, label: l.text, sub: l.date ? new Date(l.date + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) : '', source: l.source })), [p.shortlists, seed])
  const hours = hoursWatched(sessions, weekends, p.calendar, p.season.races)
  const judged = (a.lifeKeep?.length ?? 0) + (a.lifeSkip?.length ?? 0)
  const sawIt = (id: string, yes: boolean) => set({ lifeKeep: [...(a.lifeKeep ?? []).filter(x => x !== id), ...(yes ? [id] : [])], lifeSkip: [...(a.lifeSkip ?? []).filter(x => x !== id), ...(yes ? [] : [id])] })
  const rel = relationship(a, p)

  const screens: Screen[] = [
    { id: 'weekend', lap: 1, title: 'Build your race weekend', mode: 'instant' as const, onNext: () => set({ sessions, weekends, live: a.live !== false }), ready: sessions.race || sessions.qualifying || sessions.practice || sessions.sprint,
      play: <>
        <div className={styles.chips} role="group" aria-label="Sessions you watch">{(['practice', 'qualifying', 'sprint', 'race'] as const).map(k => <button type="button" key={k} aria-pressed={sessions[k]} onClick={() => set({ sessions: { ...sessions, [k]: !sessions[k] } })}>{k[0].toUpperCase() + k.slice(1)}</button>)}</div>
        <Stepper label="Weekends you watched" value={weekends} min={0} max={p.calendar.length} onChange={v => set({ weekends: v })} format={v => `${v} of ${p.calendar.length}`} />
        <Choice label="Live or later?" value={a.live === false ? 'later' : 'live'} onChange={v => set({ live: v === 'live' })} options={[{ id: 'live', label: 'Mostly live' }, { id: 'later', label: 'Mostly catch-up' }]} />
        <p className={styles.counter} aria-live="polite"><strong>About {hours} hours</strong>{hoursComparison(hours)}</p>
      </>,
      reveal: () => null },
    { id: 'clock', lap: 1, title: 'Your race-day alarms', mode: 'instant' as const, onNext: () => set({ tz }), ready: true,
      play: <>
        <label className={styles.select}>Where you watch from<select value={tz} onChange={e => set({ tz: e.target.value })}>{zones(tz).map(z => <option key={z}>{z}</option>)}</select></label>
        <AlarmClock calendar={p.calendar} tz={tz} />
      </>,
      reveal: () => null },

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
    { id: 'moment', lap: 3, title: 'Moment of the season', ready: !!a.moment && moments.some(m => m.id === a.moment), skip: moments.length < 8,
      play: <>
        <p className={styles.small}>One from every race. Pick the one you’d replay first.</p>
        <div className={styles.momentGrid} role="radiogroup" aria-label="Moment of the season">{moments.map(m => <button type="button" role="radio" key={m.id} aria-checked={a.moment === m.id} data-kind={m.kind} onClick={() => set({ moment: m.id })}>
          <small>R{m.round} · {race(m.round).replace(/ Grand Prix$/, '')}</small><b>{m.stat}</b><span>{m.text}</span></button>)}</div>
      </>,
      reveal: () => { const m = moments.find(x => x.id === a.moment)!, pct = share('moment', m.id); return <>
        <p className={styles.bigStat}>{m.stat}</p>
        <p className={styles.reveal}>{m.text}</p>
        {p.season.races[m.round] && <Replay race={p.season.races[m.round]} names={name} />}
        <p className={styles.versusFans}>{pct !== null ? `${pct}% of fans picked the same moment.` : early}</p></> } },
    { id: 'shock', lap: 3, title: 'The result you didn’t see coming', ready: !!a.shock, skip: shocks.length === 0,
      play: <Choice label="The result you didn’t see coming" value={a.shock?.id} onChange={id => set({ shock: { id } })} options={shocks.map(s => ({ id: s.id, label: `${surname(name(s.driver))} ${s.outcome === 'win' ? 'wins' : 'on the podium'}`, sub: race(s.round) }))} />,
      reveal: () => { const s = shocks.find(x => x.id === a.shock!.id)!, pct = share('shock', s.id); return <>
        <p className={styles.small}>Our model’s chance before the race</p>
        <p className={styles.bigNumber}>{percent(s.probability)}</p>
        <p className={styles.reveal}>{oddsVerdict(s)}</p>
        <OddsLadder shocks={shocks} picked={s.id} label={(x: { driver: string; round: number }) => `${surname(name(x.driver))}, ${race(x.round).replace(/ Grand Prix$/, '')}`} />
        <p className={styles.versusFans}>{pct !== null ? `${pct}% of fans picked the same shock.` : early}</p></> } },

    { id: 'radio', lap: 4, title: 'Radio message of the year', ready: !!a.radio && radio.some(r => r.id === a.radio), skip: radio.length < SHORTLIST_MIN.radio,
      play: <div className={styles.radioGrid} role="radiogroup" aria-label="Radio message of the year">{radio.map(r => <button type="button" role="radio" key={r.id} aria-checked={a.radio === r.id} style={{ '--radio': r.color } as CSSProperties} onClick={() => set({ radio: r.id })}>
        <span className={styles.radioHead}><i aria-hidden="true" />TEAM RADIO<b>{r.code}</b></span>
        <q>{r.label}</q><small>{r.sub}</small></button>)}</div>,
      reveal: () => { const r = radio.find(x => x.id === a.radio); if (!r) return null; const pct = share('radio', r.id); return <>
        <div className={styles.radioGrid}><div className={styles.radioCard} style={{ '--radio': r.color } as CSSProperties}><span className={styles.radioHead}><i aria-hidden="true" />TEAM RADIO<b>{r.code}</b></span><q>{r.label}</q><small>{r.sub}</small></div></div>
        {r.source.startsWith('http') && <a className={styles.sourceLink} href={r.source} target="_blank" rel="noreferrer">Source</a>}
        <p className={styles.versusFans}>{pct !== null ? `${pct}% of fans picked the same message.` : early}</p></> } },
    { id: 'life', lap: 4, title: 'Off the track: did you see it coming?', ready: judged >= Math.min(5, life.length), skip: life.length < SHORTLIST_MIN.life,
      play: <ul className={styles.sawList}>{life.map(l => { const v = a.lifeKeep?.includes(l.id) ? 'yes' : a.lifeSkip?.includes(l.id) ? 'no' : ''; return <li key={l.id}>
        <p><small>{l.sub}</small>{l.label}</p>
        <div role="radiogroup" aria-label={l.label}>
          <button type="button" role="radio" aria-checked={v === 'yes'} onClick={() => sawIt(l.id, true)}>Saw it coming</button>
          <button type="button" role="radio" aria-checked={v === 'no'} onClick={() => sawIt(l.id, false)}>No way</button></div></li> })}</ul>,
      reveal: () => { const yes = new Set(a.lifeKeep ?? []), seen = life.filter(l => yes.has(l.id) || a.lifeSkip?.includes(l.id)); return <>
        <p className={styles.bigStat}>{yes.size} of {seen.length}</p>
        <p className={styles.reveal}>You saw {yes.size === 1 ? 'one' : yes.size} coming. {yes.size >= seen.length * 0.6 ? 'Nothing surprises you any more.' : yes.size <= seen.length * 0.3 ? 'F1 still surprises you. Lucky.' : 'Half psychic, half shocked.'}</p>
        <ul className={styles.keptList}>{seen.map(l => { const pct = open ? fanShare(open.counts.lifeKeep?.[l.id] ?? 0, open.counts.lifeSeen?.[l.id] ?? 0) : null; return <li key={l.id} data-kept={yes.has(l.id)}>
          <span>{yes.has(l.id) ? '✓ ' : '✗ '}{l.label}{l.source.startsWith('http') && <> <a className={styles.sourceLink} href={l.source} target="_blank" rel="noreferrer">source</a></>}</span>{pct !== null && <b>{pct}%</b>}</li> })}</ul>
        <p className={styles.versusFans}>{open ? 'The percentage is the share of fans who saw it coming.' : early}</p></> } },
    { id: 'social', lap: 4, title: 'Best social media team', ready: !!a.social,
      play: <Choice label="Best social media team" value={a.social} onChange={v => set({ social: v })} options={teamOptions} />,
      reveal: () => <><p className={styles.reveal}>You picked <strong>{a.social}</strong>. No data can settle this one. Only fans can.</p>
        {open ? <Bars rows={Object.entries(open.counts.social ?? {}).sort((x, y) => y[1] - x[1]).map(([k, n]) => ({ label: k, value: n, mine: k === a.social }))} /> : <p className={styles.versusFans}>{early}</p>}</> },

    { id: 'luck', lap: 5, title: 'The luck of 2026', mode: 'show' as const, ready: true,
      play: <LuckBoard drivers={p.drivers} gains={p.season.safety_car_gains} mine={a.driverPodium?.[0]} name={name} />,
      reveal: () => null },
    { id: 'grades', lap: 5, title: 'Grade every team', ready: Object.keys(a.grades ?? {}).length >= p.teams.length,
      play: <div className={styles.grades}>{p.teams.map(t => { const g = a.grades?.[t] ?? 5; return <Stepper key={t} label={t} value={g} min={1} max={10} onChange={v => set({ grades: { ...Object.fromEntries(p.teams.map(x => [x, a.grades?.[x] ?? 5])), [t]: v } })} format={v => `${v} · ${letter(v)}`} /> })}</div>,
      reveal: () => { const worst = biggestDisagreement(a.grades!, standings); return <GradeReveal grades={a.grades!} fans={open?.grades} standings={standings} line={worst?.line} highlight={worst?.team} /> } },


    { id: 'status', lap: 6, title: 'Your relationship status', mode: 'show' as const, ready: true, skip: !a.driverPodium?.length && !a.teamPodium?.length && a.weekends === undefined,
      onNext: () => set({ relF1: rel.f1, ...(rel.team && rel.status ? { relTeam: { team: rel.team, status: rel.status } } : {}) }),
      play: <div className={styles.statusBoard}>
        <div><small>You and F1</small><b>{rel.f1}</b><span>{rel.f1Why}</span></div>
        {rel.team && <div style={{ '--status': teamColor(rel.team) } as CSSProperties}><small>You and {rel.team}</small><b>{rel.status}</b><span>{rel.why}</span></div>}
        <p className={styles.versusFans}>{(() => { const pct = share('relF1', rel.f1); return pct !== null ? `${pct}% of fans are “${rel.f1.toLowerCase()}” with F1 too.` : 'Worked out from your weekends, your podiums and your grades.' })()}</p>
      </div>,
      reveal: () => null },
    { id: 'slots', lap: 6, title: 'Who would you take…', ready: SLOTS.every(([k]) => a.slots?.[k]),
      play: <div className={styles.slots}>{SLOTS.map(([k, label]) => <label key={k} className={styles.select}>{label}<select value={a.slots?.[k] ?? ''} onChange={e => set({ slots: { ...a.slots, [k]: e.target.value } })}><option value="" disabled>Choose a driver</option>{p.drivers.map(d => <option key={d.code} value={d.code}>{d.name}</option>)}</select></label>)}</div>,
      reveal: () => <ul className={styles.plainList}>{SLOTS.map(([k, label]) => { const fav = open ? Object.entries(open.counts['slot:' + k] ?? {}).sort((x, y) => y[1] - x[1])[0]?.[0] : undefined; return <li key={k}><b>{label}</b> You: {surname(name(a.slots![k]))}{fav ? ` · Fans: ${surname(name(fav))}` : ''}</li> })}{!open && <li className={styles.versusFans}>{early}</li>}</ul> },
    { id: 'duo', lap: 6, title: 'Your top duo', mode: 'show' as const, ready: true, skip: (a.driverPodium?.length ?? 0) < 2,
      onNext: () => set({ duo: a.driverPodium!.slice(0, 2) }),
      play: (() => { if ((a.driverPodium?.length ?? 0) < 2) return null; const [x, y] = a.driverPodium!.slice(0, 2).map(c => driver.get(c)!); const fav = open ? Object.entries(open.counts.duo ?? {}).sort((m, n) => n[1] - m[1])[0]?.[0] : undefined; return <>
        <div className={styles.duo}>{[x, y].map(d => <div key={d.code} style={{ '--status': teamColor(d.team) } as CSSProperties}><b>{d.code}</b><span>{surname(d.name)}</span><small>{d.team}</small></div>)}</div>
        <p className={styles.reveal}>Your top two from the driver podium. {duoFact(x, y, p.season.pair_laps)}</p>
        <p className={styles.versusFans}>{fav ? `The fans’ #1 duo: ${fav.split('|').map(c => surname(name(c))).join(' and ')}.` : early}</p></> })(),
      reveal: () => null },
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
      {!locked || s.mode ? s.play : <div className={styles.revealBox} aria-live="polite">{s.reveal()}</div>}
      <div className={styles.transport}>
        <button type="button" className={styles.icon} aria-label="Back" onClick={() => go(step - 1)}><ArrowLeft size={18} /></button>
        {s.mode === 'show' || (s.mode === 'instant' && locked) ? <button type="button" className={styles.primary} onClick={() => { s.onNext?.(); lock(s.id); go(step + 1) }}>Next <ArrowRight size={18} /></button>
        : s.mode === 'instant' ? <>
          <button type="button" className={styles.ghost} onClick={() => go(step + 1)}>Skip</button>
          <button type="button" className={styles.primary} disabled={!s.ready} onClick={() => { s.onNext?.(); lock(s.id); go(step + 1) }}>Lock it in <ArrowRight size={18} /></button></>
        : locked ? <>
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
