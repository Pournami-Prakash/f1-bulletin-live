'use client'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import Link from 'next/link'
import { shareSiteUrl } from '@/lib/site-metadata'
import { ArrowLeft, ArrowRight, ArrowUpRight, Download, RotateCcw, Share2, Trash2 } from 'lucide-react'
import {
  alarms, biggestDisagreement, compareFriend, crowdStats, daysUntil, decodeFriend, encodeFriend, duoFact, fanShare, FAN_TYPES, NEXT_SEASON, typeShare, fanQuestionReady, fanGradeAverages, fanTypes, hoursComparison, hoursWatched, hoursYardsticks, seasonRaceHours, sessionBreakdown, letter, seasonRead,
  LIFE_DECK, MIN_VOTES, radioDraw, oddsVerdict, relationship, SHORTLIST_MIN, SLOTS, standingsGrade,
  type Answers, type FanProps, type FanResults, type FanTypeKey, type FanTypeResult, type FriendCard, type FriendRow, type Sessions,
} from '@/lib/fan-wrapped'
import { ordinal, percent, surname, teamColor } from '@/lib/wrapped'
import { AlarmClock, Choice, PodiumPicker, Preview, Replay, Slope, Stepper, Track, type Option } from './widgets'
import { drawShareCard, drawSlideCard, savePoster, shareImage } from './fanPoster'
import styles from './fan.module.css'

const STORE = 'f1b-fan-wrapped-2026'
const FRIEND = 'f1b-fan-wrapped-2026-friend'
const TO_FRIEND = -1  // a saved card index meaning "open on the friend comparison"
type Saved = { id: string; answers: Answers; step: number; locked: string[]; card?: number }
const TONE_CYCLE = ['red', 'ink', 'lilac', 'paper', 'orange', 'mint', 'yellow']
type SaveStatus = 'idle' | 'saving' | 'saved' | 'off' | 'error'
const LAP_NAMES = ['', 'Your weekends', 'Your podiums', 'The racing', 'Off the track', 'The verdicts', 'The people']
const TYPE_COLORS: Record<FanTypeKey, string> = { loyalist: '#ff675d', mystery: '#f4f3ef', prophet: '#c6b5f1', chaos: '#ff8000', owl: '#9bbbe8', heart: '#ff87bc', analyst: '#27f4d2', optimist: '#dfff58', tough: '#b6babd', neutral: '#f4f3ef', underdog: '#64c4ff' }
type Question = { id: string; lap: number; title: string; hint?: string; play: ReactNode; ready: boolean; skip?: boolean; onNext?: () => void }
type Result = { id: string; tone: string; eyebrow: string; big: ReactNode; line?: ReactNode; body?: ReactNode }

function load(): Saved {
  try { const s = JSON.parse(localStorage.getItem(STORE) ?? ''); if (s?.id) return s } catch { /* first visit */ }
  return { id: crypto.randomUUID(), answers: {}, step: 0, locked: [] }
}

export default function FanWrapped(p: FanProps) {
  const [state, setState] = useState<Saved | null>(null)
  const [results, setResults] = useState<FanResults | null | 'closed'>(null)
  const [message, setMessage] = useState('')
  const saveTimer = useRef<number | undefined>(undefined)
  const saveCtl = useRef<AbortController | null>(null)
  const [saved, setSaved] = useState<SaveStatus>('idle')
  const [retry, setRetry] = useState(0)
  const cancelSave = () => { window.clearTimeout(saveTimer.current); saveCtl.current?.abort(); saveCtl.current = null }
  const [friend, setFriend] = useState<FriendCard | null>(null)
  const openFriend = useRef(false)  // survives the effect running twice, after the link is gone from the address
  useEffect(() => {
    const s = load()
    // A challenge link: keep the friend's card on this device and, if you've already played, open on the comparison.
    const known = { drivers: new Set(p.drivers.map(d => d.code)), teams: new Set(p.teams), rounds: new Set(p.calendar.filter(c => c.raced).map(c => c.round)) }
    const url = new URL(window.location.href), code = url.searchParams.get('vs')
    let f = decodeFriend(localStorage.getItem(FRIEND), known)
    const fresh = decodeFriend(code, known)
    if (fresh) { f = fresh; localStorage.setItem(FRIEND, code!); openFriend.current = true }
    if (openFriend.current && s.step > 0) s.card = TO_FRIEND
    if (code) { url.searchParams.delete('vs'); window.history.replaceState(null, '', url.pathname + url.search + url.hash) }
    setFriend(f); setState(s)
    fetch('/api/wrapped/fans').then(r => r.json()).then(j => setResults(j.available ? j.data : 'closed')).catch(() => setResults('closed'))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => cancelSave(), [])
  const answersKey = state ? JSON.stringify(state.answers) : ''
  const counts = !!state?.locked.length
  useEffect(() => { if (state) localStorage.setItem(STORE, JSON.stringify(state)) }, [state])
  useEffect(() => {
    if (!state || !counts) return
    cancelSave()
    const id = state.id, answers = state.answers
    saveTimer.current = window.setTimeout(async () => {
      const ctl = new AbortController(); saveCtl.current = ctl
      setSaved('saving')
      try {
        const r = await fetch('/api/wrapped/fans', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, answers }), signal: ctl.signal })
        const j = await r.json().catch(() => ({}))
        if (ctl.signal.aborted) return
        setSaved(r.ok && j.saved ? 'saved' : r.ok ? 'off' : 'error')
      } catch { if (!ctl.signal.aborted) setSaved('error') }
    }, 800)
  }, [answersKey, counts, retry]) // eslint-disable-line react-hooks/exhaustive-deps
  const [deleting, setDeleting] = useState(false)
  const remove = async () => {
    if (!state) return
    cancelSave(); setDeleting(true); setMessage('')
    try {
      const r = await fetch('/api/wrapped/fans', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: state.id }) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok || !j.deleted) throw new Error('not deleted')
      localStorage.removeItem(STORE); setSaved('idle')
      setState({ id: crypto.randomUUID(), answers: {}, step: 0, locked: [] })
    } catch {
      // Keep the id so the delete can be tried again; stop counting these answers until it works.
      setState(s => s && { ...s, locked: [] })
      setMessage('We couldn’t delete your answers just now. Nothing new will be saved. Try again in a moment.')
    } finally { setDeleting(false) }
  }

  const driver = useMemo(() => new Map(p.drivers.map(d => [d.code, d])), [p.drivers])
  const name = (c: string) => driver.get(c)?.name ?? c
  const race = (r: number | string) => p.raceNames[Number(r)] ?? `Round ${r}`
  const circuitOf = (r?: number) => r ? p.calendar.find(c => c.round === r)?.circuit : undefined
  const trackArt = (r?: number) => r && circuitOf(r) ? <Track circuit={circuitOf(r)} /> : undefined
  const a = state?.answers ?? {}
  const set = (patch: Partial<Answers>) => setState(s => s && { ...s, answers: { ...s.answers, ...patch } })
  const tz = a.tz ?? (typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'UTC')
  const sessions: Sessions = a.sessions ?? { practice: false, qualifying: true, sprint: false, race: true }
  // A season-so-far recap: only weekends that have happened count.
  const raced = p.calendar.filter(c => c.raced && p.season.races[c.round])
  const weekends = Math.min(a.weekends ?? raced.length, raced.length)
  const p1Team = driver.get(a.driverPodium?.[0] ?? '')?.team
  const color = p1Team ? teamColor(p1Team) : '#e10600'
  const open = results && results !== 'closed' && results.total >= MIN_VOTES ? results : null
  const early = results && results !== 'closed' ? `Early results: ${results.total.toLocaleString('en-GB')} ${results.total === 1 ? 'fan' : 'fans'} so far. Each comparison appears after ${MIN_VOTES} answers to that question; team averages need ${MIN_VOTES} grades for that team.` : 'Fan results open soon. Your answers will count.'
  const share = (q: string, k: string) => open ? fanShare(open.counts[q]?.[k] ?? 0, Object.values(open.counts[q] ?? {}).reduce((x, y) => x + y, 0)) : null

  const driverOptions: Option[] = p.drivers.map(d => ({ id: d.code, label: surname(d.name), sub: d.team }))
  const teamOptions: Option[] = p.teams.map(t => ({ id: t, label: t }))
  const moments = p.shortlists?.moments ?? []
  // The hand-picked shock results; the model's odds show on the card when it priced that race.
  const shocks = p.shortlists?.shocks ?? [], letdowns = p.shortlists?.letdowns ?? [], photos = p.shortlists?.photos ?? []
  // Where the photos were published, so fans can see them before picking.
  const photoSources = [...new Set(photos.map(ph => ph.source))], previews = p.shortlists?.previews ?? {}
  const modelShocks = useMemo(() => p.drivers.flatMap(d => d.shocks), [p.drivers])
  const standings = p.season.team_standings
  const seed = state?.id ?? ''
  const radio = useMemo(() => shuffle(radioDraw(shuffle(p.shortlists?.radio ?? [], seed)), seed + 'b').map(r => { const d = driver.get(r.drivers[0] ?? ''); return { id: r.id, label: r.text, code: r.drivers[0] ?? 'F1', color: d ? teamColor(d.team) : '#e10600', sub: `${r.speaker ?? r.drivers.map(name).join(' & ')}${r.round ? ' · ' + race(r.round) : ''}`, source: r.source } }), [p.shortlists, seed]) // eslint-disable-line react-hooks/exhaustive-deps
  const life = useMemo(() => shuffle(p.shortlists?.life ?? [], seed).slice(0, LIFE_DECK).map(l => ({ id: l.id, label: l.text, sub: l.date ? new Date(l.date + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }) : '', source: l.source })), [p.shortlists, seed])
  const hours = hoursWatched(sessions, weekends, raced, p.season.races)
  const sessionRows = sessionBreakdown(sessions, weekends, raced, p.season.races)
  const estimatedMinutes = sessionRows.reduce((n, row) => n + row.minutes, 0)
  const judged = (a.lifeKeep?.length ?? 0) + (a.lifeSkip?.length ?? 0)
  const sawIt = (id: string, yes: boolean) => set({ lifeKeep: [...(a.lifeKeep ?? []).filter(x => x !== id), ...(yes ? [id] : [])], lifeSkip: [...(a.lifeSkip ?? []).filter(x => x !== id), ...(yes ? [] : [id])] })
  const rel = relationship(a, p)

  const advTimer = useRef<number | undefined>(undefined)
  /** One-tap questions move on by themselves, a beat after the tap. */
  const pick = (id: string, patch: Partial<Answers>) => {
    set(patch)
    window.clearTimeout(advTimer.current)
    advTimer.current = window.setTimeout(() => { setState(s => s && { ...s, locked: s.locked.includes(id) ? s.locked : [...s.locked, id], step: s.step + 1 }); window.scrollTo({ top: 0 }) }, 320)
  }
  const short = (r: number | string) => race(r).replace(/ Grand Prix$/, ' GP')

  const questions: Question[] = ([
    { id: 'weekend', lap: 1, title: 'Build your race weekend', hint: 'Which sessions, and how many weekends?', ready: sessions.race || sessions.qualifying || sessions.practice || sessions.sprint,
      onNext: () => set({ sessions, weekends, live: a.live !== false }),
      play: <>
        <div className={styles.chips} role="group" aria-label="Sessions you watch">{(['practice', 'qualifying', 'sprint', 'race'] as const).map(k => <button type="button" key={k} aria-pressed={sessions[k]} onClick={() => set({ sessions: { ...sessions, [k]: !sessions[k] } })}>{k[0].toUpperCase() + k.slice(1)}</button>)}</div>
        <Stepper label="Race weekends you watched" value={weekends} min={0} max={raced.length} onChange={v => set({ weekends: v })} format={v => `${v} of ${raced.length} so far`} />
        <Choice label="Live or later?" value={a.live === false ? 'later' : 'live'} onChange={v => set({ live: v === 'live' })} options={[{ id: 'live', label: 'Mostly live' }, { id: 'later', label: 'Mostly catch-up' }]} />
      </> },
    { id: 'clock', lap: 1, title: 'Where do you watch from?', hint: 'We’ll count your alarms.', ready: true, onNext: () => set({ tz }),
      play: <label className={styles.select}>Your time zone<select value={tz} onChange={e => set({ tz: e.target.value })}>{zones(tz).map(z => <option key={z}>{z}</option>)}</select></label> },
    { id: 'drivers', lap: 2, title: 'Driver of the year', hint: 'Tap three, in order.', ready: (a.driverPodium?.length ?? 0) === 3,
      play: <PodiumPicker label="Driver of the year" options={driverOptions} value={a.driverPodium ?? []} onChange={v => set({ driverPodium: v })} /> },
    { id: 'tip', lap: 2, title: 'Before the season, who did you back?', hint: 'And where did you think they’d finish?', ready: !!a.tip?.driver,
      play: <>
        <label className={styles.select}>Your pre-season pick<select value={a.tip?.driver ?? ''} onChange={e => set({ tip: { driver: e.target.value, guess: a.tip?.guess ?? 1 } })}><option value="" disabled>Choose a driver</option>{p.drivers.map(d => <option key={d.code} value={d.code}>{d.name}</option>)}</select></label>
        {a.tip?.driver && <Stepper label="Where you thought they’d finish" value={a.tip.guess} min={1} max={p.drivers.length} onChange={v => set({ tip: { ...a.tip!, guess: v } })} format={ordinal} />}
      </> },
    { id: 'teams', lap: 2, title: 'Team of the year', hint: 'Tap three, in order.', ready: (a.teamPodium?.length ?? 0) === 3,
      play: <PodiumPicker label="Team of the year" options={teamOptions} value={a.teamPodium ?? []} onChange={v => set({ teamPodium: v })} /> },
    { id: 'races', lap: 3, title: 'Race of the year', hint: 'Tap three, in order.', ready: (a.racePodium?.length ?? 0) === 3,
      play: <PodiumPicker label="Race of the year" options={raced.map(c => ({ id: String(c.round), label: short(c.round), sub: `Round ${c.round}` }))} value={(a.racePodium ?? []).map(String)} onChange={v => set({ racePodium: v.map(Number) })} /> },
    { id: 'moment', lap: 3, title: 'Moment of the season', hint: 'One from every race. Tap the one you’d replay first.', ready: !!a.moment && moments.some(m => m.id === a.moment), skip: moments.length < 8,
      play: <div className={styles.momentGrid} role="radiogroup" aria-label="Moment of the season">{moments.map(m => <button type="button" role="radio" key={m.id} aria-checked={a.moment === m.id} data-kind={m.kind} onClick={() => pick('moment', { moment: m.id })}>
        <small>R{m.round} · {short(m.round)}</small><b>{m.stat}</b><span>{m.text}</span><Track circuit={circuitOf(m.round)} /></button>)}</div> },
    { id: 'shock', lap: 3, title: 'The result you didn’t see coming', hint: 'Tap one.', ready: !!a.shock, skip: shocks.length < 4,
      play: <Choice label="The result you didn’t see coming" value={a.shock?.id} onChange={id => pick('shock', { shock: { id } })} options={shocks.map(s => ({ id: s.id, label: s.label, sub: s.sub, art: trackArt(s.round) }))} /> },
    { id: 'letdown', lap: 3, title: 'Biggest letdown of the season', hint: 'Tap one.', ready: !!a.letdown && letdowns.some(l => l.id === a.letdown), skip: letdowns.length < 4,
      play: <Choice label="Biggest letdown of the season" value={a.letdown} onChange={id => pick('letdown', { letdown: id })} options={letdowns.map(l => ({ id: l.id, label: l.label, sub: l.sub, art: trackArt(l.round) }))} /> },
    { id: 'radio', lap: 4, title: 'Radio message of the year', hint: 'Tap one.', ready: !!a.radio && radio.some(r => r.id === a.radio), skip: radio.length < SHORTLIST_MIN.radio,
      play: <div className={styles.radioGrid} role="radiogroup" aria-label="Radio message of the year">{radio.map(r => <button type="button" role="radio" key={r.id} aria-checked={a.radio === r.id} style={{ '--radio': r.color } as CSSProperties} onClick={() => pick('radio', { radio: r.id })}>
        <span className={styles.radioHead}><i aria-hidden="true" />TEAM RADIO<b>{r.code}</b></span><q>{r.label}</q><small>{r.sub}</small></button>)}</div> },
    { id: 'photo', lap: 4, title: 'Photo of the year', hint: 'See them first, then tap one.', ready: !!a.photo && photos.some(ph => ph.id === a.photo), skip: photos.length < 4,
      play: <>
        <div className={styles.previews}>{photoSources.map(url => <Preview key={url} url={url} preview={previews[url]} />)}</div>
        <Choice label="Photo of the year" value={a.photo} onChange={id => pick('photo', { photo: id })} options={photos.map(ph => ({ id: ph.id, label: ph.label, sub: `${ph.sub} · ${ph.credit}`, art: trackArt(ph.round) }))} />
      </> },
    { id: 'life', lap: 4, title: 'Off the track: did you see it coming?', ready: judged >= Math.min(5, life.length), skip: life.length < SHORTLIST_MIN.life,
      play: <ul className={styles.sawList}>{life.map(l => { const v = a.lifeKeep?.includes(l.id) ? 'yes' : a.lifeSkip?.includes(l.id) ? 'no' : ''; return <li key={l.id}>
        <p><small>{l.sub}</small>{l.label}</p>
        <div role="radiogroup" aria-label={l.label}>
          <button type="button" role="radio" aria-checked={v === 'yes'} onClick={() => sawIt(l.id, true)}>Saw it coming</button>
          <button type="button" role="radio" aria-checked={v === 'no'} onClick={() => sawIt(l.id, false)}>No way</button></div></li> })}</ul> },
    { id: 'social', lap: 4, title: 'Best social media team', hint: 'Tap one.', ready: !!a.social,
      play: <Choice label="Best social media team" value={a.social} onChange={v => pick('social', { social: v })} options={teamOptions} /> },
    { id: 'grades', lap: 5, title: 'Grade the teams', hint: 'Out of 10. Grade the ones you have a view on; tap a grade again to clear it.', ready: Object.keys(a.grades ?? {}).length >= 3,
      play: <div className={styles.grades}>{p.teams.map(t => <GradeRow key={t} team={t} value={a.grades?.[t]} onChange={v => { const g = { ...a.grades }; if (v === undefined) delete g[t]; else g[t] = v; set({ grades: g }) }} />)}</div> },
    { id: 'slots', lap: 6, title: 'Who would you take…', ready: SLOTS.every(([k]) => a.slots?.[k]),
      play: <div className={styles.slots}>{SLOTS.map(([k, label]) => <label key={k} className={styles.select}>{label}<select value={a.slots?.[k] ?? ''} onChange={e => set({ slots: { ...a.slots, [k]: e.target.value } })}><option value="" disabled>Choose a driver</option>{p.drivers.map(d => <option key={d.code} value={d.code}>{d.name}</option>)}</select></label>)}</div> },
  ] as Question[]).filter(q => !q.skip)

  // ---------------------------------------------------------------- the results, as a story
  const top = driver.get(a.driverPodium?.[0] ?? '')
  const night = alarms(raced, tz)
  const raceHours = seasonRaceHours(raced, p.season.races)
  const pctLine = (pct: number | null, text: (n: number) => string) => pct !== null ? text(pct) : null
  const fanNote = (text: string | null) => text ? <p className={styles.storyNote}>{text}</p> : undefined
  const moment = moments.find(m => m.id === a.moment), shock = shocks.find(s => s.id === a.shock?.id), odds = modelShocks.find(s => s.id === a.shock?.id), letdown = letdowns.find(l => l.id === a.letdown), photo = photos.find(ph => ph.id === a.photo), radioPick = radio.find(r => r.id === a.radio)
  const seen = life.filter(l => a.lifeKeep?.includes(l.id) || a.lifeSkip?.includes(l.id)), saw = seen.filter(l => a.lifeKeep?.includes(l.id)).length
  const tipped = a.tip ? driver.get(a.tip.driver) : undefined, tipOff = tipped && a.tip ? Math.abs(tipped.position - a.tip.guess) : 0
  const worst = a.grades && Object.keys(a.grades).length ? biggestDisagreement(a.grades, standings) : null
  const duo = (a.driverPodium?.length ?? 0) >= 2 ? a.driverPodium!.slice(0, 2).map(c => driver.get(c)!) : null
  // The fan's P1: their costliest retirement, by the place they were in when it ended.
  const setback = (() => {
    const s = top?.setbacks; if (!s) return null
    const out = s.results.filter(r => r.status === 'Retired').map(r => { const w = s.retirements.find(x => x.round === r.round); const pos = w?.position_when_out && w.position_when_out > 0 ? w.position_when_out : null
      return { round: r.round, position: pos, lap: w?.laps_completed ?? 0, of: w?.race_laps ?? 0, cause: w?.cause_confirmed ?? null, points: pos && pos <= 10 ? [25, 18, 15, 12, 10, 8, 6, 4, 2, 1][pos - 1] : 0 } })
    return out.sort((x, y) => (x.position ?? 99) - (y.position ?? 99) || y.lap - x.lap)[0] ?? null
  })()
  const [main, dash] = fanTypes(a, p)
  // What a challenge link carries about you, and how it lines up with a friend's.
  const myCard: FriendCard = { k: main.key, d: a.driverPodium?.[0], t: a.teamPodium?.[0], r: a.racePodium?.[0], w: a.weekends, s: a.relF1 ?? (a.weekends !== undefined || rel.team ? rel.f1 : undefined) }
  const versus = friend ? compareFriend(myCard, friend, { driver: c => surname(name(c)), race: r => short(r) }) : null
  const crowd = open ? crowdStats(a, open, r => short(r)) : []
  const fanDuo = open && fanQuestionReady(open, 'duo') ? Object.entries(open.counts.duo ?? {}).sort((m, n) => n[1] - m[1])[0]?.[0] : undefined

  const cards: Result[] = ([
    a.weekends !== undefined && a.sessions && { id: 'hours', tone: 'red', eyebrow: 'Your season, on the clock', big: <><span>~{hours}</span><small>hours of F1</small></>, line: hoursComparison(hours, raceHours),
      body: <><ul className={styles.yardsticks} aria-label="Your hours, measured in racing">{hoursYardsticks(hours, raceHours).map(y => <li key={y.label}><b>{y.value}</b><span>{y.label}</span></li>)}</ul><dl className={styles.sessionBreakdown} aria-label="Estimated hours by session">{sessionRows.map(row => <div key={row.key}>
        <dt>{row.label}</dt><dd>{(row.minutes / 60).toLocaleString('en-GB', { maximumFractionDigits: 1 })} h</dd>
        <span aria-hidden="true"><i style={{ width: `${estimatedMinutes ? row.minutes / estimatedMinutes * 100 : 0}%` }} /></span>
      </div>)}</dl><p className={styles.storyNote}>An estimate from {weekends} of {raced.length} weekends, mostly {a.live === false ? 'on catch-up' : 'live'}. Rounded.</p></> },
    a.tz && { id: 'alarms', tone: 'ink', eyebrow: `Race starts so far, in ${tz.replace(/_/g, ' ')}`, big: <><CountUp to={night} /><small>{night === 1 ? 'alarm' : 'alarms'}</small></>, line: night >= 5 ? 'Your alarm deserves a podium.' : night ? 'Your sleep mostly survived.' : 'Every race at a civilised hour. Lucky you.',
      body: <AlarmClock calendar={raced} tz={tz} quiet /> },
    top && { id: 'drivers', tone: 'team', eyebrow: 'Your driver of the year', big: surname(top.name), line: <>{surname(top.name)}’s season in one line: {top.hook}.</>,
      body: <><dl className={styles.driverNumbers}><div><dt>Championship</dt><dd>P{top.position}</dd></div><div><dt>Season points</dt><dd>{top.points}</dd></div>{share('driverP1', top.code) !== null && <div><dt>Fans’ P1 vote</dt><dd>{share('driverP1', top.code)}%</dd></div>}</dl><PodiumComparison picks={a.driverPodium!} fans={open?.tables.drivers} votes={open?.podiumCounts?.drivers} actual={[...p.drivers].sort((x, y) => x.position - y.position).slice(0, 3).map(d => ({ id: d.code, points: d.points }))} label={c => surname(name(c))} />
        <Link className={styles.action} href={`/wrapped/${top.slug}`}>Open {surname(top.name)}’s Wrapped <ArrowUpRight size={15} /></Link></> },
    tipped && { id: 'tip', tone: 'lilac', eyebrow: 'Your pre-season call', big: tipOff === 0 ? 'Called it' : `Off by ${tipOff}`, line: <>You backed {surname(tipped.name)} to finish {ordinal(a.tip!.guess)}. They finished <b>{ordinal(tipped.position)}</b>.{tipOff === 0 ? ' Exactly.' : tipOff <= 2 ? ' Close.' : ' Bold, though.'}</> },
    a.teamPodium?.length === 3 && { id: 'teams', tone: 'paper', eyebrow: 'Your team of the year', big: a.teamPodium[0],
      line: (() => { const t = standings.find(t => t.team === a.teamPodium![0]); return t ? `Your winner finished ${ordinal(t.position)} in the championship, with ${t.points} points.` : undefined })(),
      body: <PodiumComparison picks={a.teamPodium} fans={open?.tables.teams} votes={open?.podiumCounts?.teams} actual={standings.slice(0, 3).map(t => ({ id: t.team, points: t.points }))} label={t => t} /> },
    a.racePodium?.length === 3 && p.season.races[a.racePodium[0]] && { id: 'race', tone: 'orange', eyebrow: 'Your race of the year', big: short(a.racePodium[0]), line: 'Here’s how the front ran.',
      body: <Replay race={p.season.races[a.racePodium[0]]} names={name} /> },
    moment && { id: 'moment', tone: 'mint', eyebrow: `Your moment of the season · ${short(moment.round)}`, big: moment.stat, line: moment.text,
      body: <><Track circuit={circuitOf(moment.round)} className={styles.storyTrack} />{fanNote(pctLine(share('moment', moment.id), n => `${n}% of fans picked the same moment.`))}</> },
    shock && { id: 'shock', tone: 'yellow', eyebrow: `The one you didn’t see coming · ${shock.sub}`, big: shock.stat, line: shock.line,
      body: <><Track circuit={circuitOf(shock.round)} className={styles.storyTrack} />{fanNote(odds ? oddsVerdict(odds) : pctLine(share('shock', shock.id), n => `${n}% of fans picked this one too.`))}</> },
    // An answer given before the list was hand-picked: show the model's odds, as before.
    !shock && odds && { id: 'shock', tone: 'yellow', eyebrow: `The one you didn’t see coming · ${surname(name(odds.driver))}, ${short(odds.round)}`, big: percent(odds.probability), line: oddsVerdict(odds) },
    letdown && { id: 'letdown', tone: 'night', eyebrow: `Your biggest letdown · ${letdown.sub}`, big: letdown.stat, line: letdown.line,
      body: <><Track circuit={circuitOf(letdown.round)} className={styles.storyTrack} />{fanNote(pctLine(share('letdown', letdown.id), n => `${n}% of fans felt the same.`))}</> },
    radioPick && { id: 'radio', tone: 'ink', eyebrow: 'Your radio message of the year', big: <span className={styles.storyQuote}>“{radioPick.label}”</span>, line: radioPick.sub,
      body: fanNote(pctLine(share('radio', radioPick.id), n => `${n}% of fans picked the same message.`)) },
    photo && { id: 'photo', tone: 'paper', eyebrow: `Your photo of the year · ${photo.sub}`, big: photo.stat, line: `${photo.line} ${photo.credit}.`,
      body: <>
        {previews[photo.source] ? <div className={styles.previews} data-one><Preview url={photo.source} preview={previews[photo.source]} /></div> : <a className={`${styles.action} ${styles.photoSee}`} href={photo.source} target="_blank" rel="noopener noreferrer">See the photo <ArrowUpRight size={15} /></a>}
        {fanNote(pctLine(share('photo', photo.id), n => `${n}% of fans picked the same photo.`))}
      </> },
    seen.length > 0 && { id: 'life', tone: 'lilac', eyebrow: 'Off the track', big: <><CountUp to={saw} /><small>of {seen.length} seen coming</small></>, line: saw >= seen.length * 0.6 ? 'Nothing surprises you any more.' : saw <= seen.length * 0.3 ? 'F1 still surprises you. Lucky.' : 'Half psychic, half shocked.' },
    a.social && { id: 'social', tone: 'red', eyebrow: 'Best social media team', big: a.social, line: 'No data can settle this one. Only fans can.',
      body: open && fanQuestionReady(open, 'social') ? <Bars rows={Object.entries(open.counts.social ?? {}).sort((x, y) => y[1] - x[1]).map(([k, n]) => ({ label: k, value: n, mine: k === a.social }))} /> : undefined },
    setback && top && { id: 'circumstances', tone: 'paper', eyebrow: `${surname(top.name)}’s hardest Sunday · ${race(setback.round)}`, big: setback.position ? `Out from P${setback.position}` : 'Out of the race',
      line: <>Retired on lap {setback.lap} of {setback.of}.{setback.points ? ` Holding P${setback.position} to the flag would have been worth ${setback.points} points — a what-if, not points lost.` : ''}{setback.cause ? ` Cause: ${setback.cause}.` : ' The cause isn’t confirmed in our data.'}</>,
      body: <Link className={styles.action} href={`/wrapped/${top.slug}#setbacks`}>Every retirement, race report and Safety Car in {surname(top.name)}’s Wrapped <ArrowUpRight size={15} /></Link> },
    !setback && top?.setbacks && top.setbacks.results.every(r => ['Finished', 'Lapped', 'Did not start'].includes(r.status)) && { id: 'circumstances', tone: 'paper', eyebrow: `${surname(top.name)}’s reliability`, big: 'Never out', line: `${surname(top.name)} finished every Grand Prix they started this season.` },
    a.grades && Object.keys(a.grades).length > 0 && { id: 'grades', tone: 'mint', eyebrow: 'Your team grades', big: worst ? worst.team : 'Fair judge', line: worst?.line ?? 'Your grades line up with the standings.',
      body: <GradeReveal grades={a.grades} fans={open ? fanGradeAverages(open) : undefined} standings={standings} highlight={worst?.team} /> },
    crowd.length > 0 && { id: 'crowd', tone: 'ink', eyebrow: 'You and the other fans', big: crowd[0].big, line: crowd[0].text,
      body: crowd.length > 1 ? <ul className={styles.crowdList}>{crowd.slice(1).map(c => <li key={c.id}><b>{c.big}</b><span>{c.text}</span></li>)}</ul> : undefined },
    (a.weekends !== undefined || rel.team) && { id: 'status', tone: 'night', eyebrow: 'Your grid status', big: rel.f1,
      body: <RelationshipReveal rel={rel} /> },
    SLOTS.some(([k]) => a.slots?.[k]) && { id: 'slots', tone: 'yellow', eyebrow: 'Who you’d take', big: surname(name(a.slots![SLOTS.find(([k]) => a.slots?.[k])![0]])),
      body: <ul className={styles.storyList}>{SLOTS.filter(([k]) => a.slots?.[k]).map(([k, label]) => { const fav = open && fanQuestionReady(open, 'slot:' + k) ? Object.entries(open.counts['slot:' + k] ?? {}).sort((x, y) => y[1] - x[1])[0]?.[0] : undefined; return <li key={k}><span>{label}</span><b>{surname(name(a.slots![k]))}</b>{fav && <small>Fans: {surname(name(fav))}</small>}</li> })}</ul> },
    duo && { id: 'duo', tone: 'team', eyebrow: 'Your top duo', big: `${duo[0].code} + ${duo[1].code}`, line: duoFact(duo[0], duo[1], p.season.pair_laps),
      body: fanDuo ? <p className={styles.storyNote}>The fans’ #1 duo: {fanDuo.split('|').map(c => surname(name(c))).join(' and ')}.</p> : undefined },
    versus && versus.rows.length > 0 && { id: 'friend', tone: 'paper', eyebrow: 'You vs your friend', big: <><span>{versus.same}/{versus.rows.length}</span><small>picks match</small></>, line: versus.line,
      body: <FriendTable rows={versus.rows} /> },
  ].filter(Boolean) as Result[]).map((c, i) => ({ ...c, tone: c.tone === 'night' ? c.tone : TONE_CYCLE[i % TONE_CYCLE.length] }))

  if (!state) return <main id="main-content" className={styles.shell} />
  const Q = questions.length
  const step = Math.min(state.step, Q + 1)
  const go = (n: number) => { window.clearTimeout(advTimer.current); setState(s => s && { ...s, step: Math.max(0, Math.min(Q + 1, n)), card: 0 }); window.scrollTo({ top: 0 }) }
  // Skipped questions stay unanswered: only what the fan confirmed is kept, and the relationship is read from those final answers.
  const finish = () => setState(s => {
    if (!s) return s
    const ans = { ...s.answers }, r = relationship(ans, p)
    delete ans.relF1; delete ans.relTeam; delete ans.duo
    if (ans.weekends !== undefined || r.team) ans.relF1 = r.f1
    if (r.team && r.status) ans.relTeam = { team: r.team, status: r.status }
    if ((ans.driverPodium?.length ?? 0) >= 2) ans.duo = ans.driverPodium!.slice(0, 2)
    return { ...s, answers: ans }
  })
  const next = (q: Question) => { q.onNext?.(); setState(s => s && { ...s, locked: q.ready && !s.locked.includes(q.id) ? [...s.locked, q.id] : s.locked }); if (step === Q) finish(); go(step + 1) }
  const friendCard = cards.findIndex(c => c.id === 'friend')
  const card = state.card === TO_FRIEND ? (friendCard >= 0 ? friendCard : cards.length) : Math.min(state.card ?? 0, cards.length)
  const toCard = (n: number) => setState(s => s && { ...s, card: Math.max(0, Math.min(cards.length, n)) })

  let body: ReactNode
  if (step === 0) body = <section className={`${styles.card} ${styles.intro}`}>
    <p className={styles.eyebrow}>F1 BULLETIN · FAN WRAPPED 2026</p>
    <h1 className={styles.title}>Your 2026,<br />according to you.</h1>
    {friend && <p className={styles.friendBanner}>Your friend is <b>{FAN_TYPES.find(t => t[0] === friend.k)?.[1]}</b>. Play, then compare.</p>}
    <ol className={styles.lapList} aria-label="The six laps">{LAP_NAMES.slice(1).map((n, i) => <li key={n}><b>{i + 1}</b>{n}</li>)}</ol>
    <p className={styles.lede}>{Q} quick questions, then your season comes back to you as a story: your hours, your picks against the fans and the race data, and your fan type. About three minutes.</p>
    <button type="button" className={styles.primary} onClick={() => go(1)}>Lights out <ArrowRight size={18} /></button>
    <p className={styles.small}>Your answers are anonymous and counted in the fan results. Nothing about you is stored except your picks. You can delete them at the end.</p>
  </section>
  else if (step <= Q) {
    const q = questions[step - 1]
    body = <section className={`${styles.card} ${styles.quizCard}`} key={q.id} aria-labelledby={'q-' + q.id}>
      <p className={styles.lapBand}><b>{q.lap}</b><span>LAP {q.lap} OF 6 · QUESTION {step} OF {Q}<br /><strong>{LAP_NAMES[q.lap]}</strong></span></p>
      <div className={styles.questionHead}><h2 id={'q-' + q.id} className={styles.question}>{q.title}</h2>{q.hint && <p className={styles.hint}>{q.hint}</p>}</div>
      {q.play}
      <div className={styles.transport}>
        <button type="button" className={styles.icon} aria-label="Back" onClick={() => go(step - 1)}><ArrowLeft size={18} /></button>
        <button type="button" className={styles.ghost} onClick={() => { if (step === Q) finish(); go(step + 1) }}>Skip</button>
        <button type="button" className={styles.primary} disabled={!q.ready} onClick={() => next(q)}>{step === Q ? 'See your Wrapped' : 'Next'} <ArrowRight size={18} /></button>
      </div>
      {saved === 'error' && <p className={styles.saveError} role="status">Your answers didn’t save. They’re kept on this device. <button type="button" onClick={() => setRetry(n => n + 1)}>Try again</button></p>}
    </section>
  } else if (card < cards.length) {
    const c = cards[card], tone = c.tone === 'team' ? undefined : c.tone
    body = <section className={styles.story} data-chapter={c.id} aria-roledescription="story" aria-label="Your Fan Wrapped">
      <article key={c.id} className={styles.storySlide} data-chapter={c.id} data-tone={tone ?? 'team'} aria-live="polite"
        onKeyDown={e => { if ((e.target as HTMLElement).closest('input,select,textarea,button,a,[role=slider]')) return; if (e.key === 'ArrowRight') toCard(card + 1); if (e.key === 'ArrowLeft') toCard(card - 1) }} tabIndex={0}>
        <p className={styles.storyEyebrow}>{c.eyebrow}</p>
        <h2 className={styles.storyBig} style={c.id === 'status' && typeof c.big === 'string' ? { fontSize: `clamp(24px, ${170 / c.big.length}cqw, 76px)` } : undefined}>{c.big}</h2>
        {c.line && <p className={styles.storyLine} data-share-line>{c.line}</p>}
        {c.body && <div className={styles.storyBody}>{c.body}</div>}
      </article>
      <div className={styles.storyNav}>
        <button type="button" className={styles.icon} aria-label="Previous" onClick={() => card === 0 ? go(Q) : toCard(card - 1)}><ArrowLeft size={18} /></button>
        <span><span className={styles.navWord}>Chapter </span>{card + 1} of {cards.length + 1}</span>
        <button type="button" className={styles.icon} aria-label="Share this card" onClick={e => shareSlide(e.currentTarget, c.id)}><Share2 size={17} /></button>
        <button type="button" className={styles.primary} onClick={() => toCard(card + 1)}>{card === cards.length - 1 ? 'Your fan type' : 'Next'} <ArrowRight size={18} /></button>
      </div>
    </section>
  } else {
    const typeColor = TYPE_COLORS[main.key] ?? color
    const said = seasonRead(a, p, a.weekends !== undefined && a.sessions ? hours : 0)
    const shareCard = (format: 'post' | 'story') => drawShareCard({ main, dash, color: typeColor, tile: TYPE_SCENES[main.key], said, format })
    const typePct = open ? typeShare(open, main.key) : null
    const friendType = friend ? FAN_TYPES.find(t => t[0] === friend.k)?.[1] : undefined
    body = <FanTypeReveal main={main} dash={dash} typeColor={typeColor} metrics={[
      ...(top ? [{ value: surname(top.name), label: 'Your driver of the year' }] : []),
      ...(a.racePodium?.length ? [{ value: short(a.racePodium[0]), label: 'Your race of the year' }] : []),
      ...(a.teamPodium?.length ? [{ value: a.teamPodium[0], label: 'Your team of the year' }] : []),
      ...(!top && a.slots?.roadTrip ? [{ value: surname(name(a.slots.roadTrip)), label: 'Your road-trip partner' }] : []),
      ...(!a.racePodium?.length && a.slots?.karaoke ? [{ value: surname(name(a.slots.karaoke)), label: 'Your karaoke partner' }] : []),
      ...(!a.teamPodium?.length && a.slots?.quiz ? [{ value: surname(name(a.slots.quiz)), label: 'Your pub-quiz partner' }] : []),
    ]}
      share={() => shareCard('post')} story={() => shareCard('story')}
      note={[typePct !== null ? `${typePct}% of fans got this type.` : '', friendType ? `Your friend is ${friendType}.` : ''].filter(Boolean).join(' ')}>
      <div className={styles.endActions}>
        <button type="button" className={styles.primary} onClick={async () => { const text = `I’m ${main.title}. Think your F1 season beats mine?`; const url = `${shareSiteUrl}/wrapped/fans?vs=${encodeFriend(myCard)}`; try { if (navigator.share) await navigator.share({ title: 'Fan Wrapped 2026', text, url }); else { await navigator.clipboard.writeText(text + ' ' + url); setMessage('Link copied. Send it to a friend.') } } catch { /* share closed */ } }}><Share2 size={16} /> Challenge a friend</button>
        {top && <Link className={styles.action} href={`/wrapped/${top.slug}`}>{surname(top.name)}’s Wrapped <ArrowUpRight size={15} /></Link>}
      </div>
      <p className={styles.small} role="status">{message || saveLine(saved)}</p>
      {saved === 'error' && <button type="button" className={styles.ghost} onClick={() => setRetry(n => n + 1)}>Try saving again</button>}
      {!open && results && results !== 'closed' && <p className={styles.small}>{early}</p>}
      <div className={styles.quietLinks}>
        <button type="button" onClick={() => toCard(0)}><ArrowLeft size={14} /> Watch your story again</button>
        <button type="button" onClick={() => go(1)}><RotateCcw size={14} /> Play again</button>
        <button type="button" disabled={deleting} onClick={remove}><Trash2 size={14} /> {deleting ? 'Deleting…' : 'Delete my answers'}</button>
      </div>
      <SignOff />
    </FanTypeReveal>
  }

  return <main id="main-content" className={styles.shell} data-phase={step === 0 ? 'intro' : step <= Q ? 'quiz' : 'story'} style={{ '--team': color } as CSSProperties}>
    <header className={styles.header}><Link href="/wrapped" className={styles.back}><ArrowLeft size={16} /> Driver Wrapped</Link><span>FAN WRAPPED ’26</span></header>
    {step > 0 && step <= Q && <div className={styles.laps} aria-hidden="true">{questions.map((q, i) => <i key={q.id} data-done={state.locked.includes(q.id)} data-current={i === step - 1} />)}</div>}
    {body}
  </main>
}

/** Classic seeding: the two strongest moments can only meet in the final. */
const saveLine = (s: SaveStatus) => s === 'saved' ? 'Your answers are saved and counted in the fan results.' : s === 'saving' ? 'Saving your answers…' : s === 'error' ? 'Your answers didn’t save. They’re kept on this device.' : s === 'off' ? 'Fan results aren’t open yet, so your answers are kept on this device only.' : ''

/** One team, ten grades: nothing is set until the fan taps, and tapping the same grade clears it. */
function GradeRow({ team, value, onChange }: { team: string; value?: number; onChange: (v: number | undefined) => void }) {
  return <div className={styles.gradeRow} role="radiogroup" aria-label={`Grade for ${team}`}>
    <span>{team}<b>{value ? `${value} · ${letter(value)}` : 'Not graded'}</b></span>
    <div>{Array.from({ length: 10 }, (_, i) => i + 1).map(g => <button type="button" role="radio" key={g} aria-checked={value === g} aria-label={`${g} out of 10`} data-on={value !== undefined && g <= value} onClick={() => onChange(value === g ? undefined : g)}>{g}</button>)}</div>
  </div>
}

function shuffle<T extends { id: string }>(items: T[], seed: string) {
  const h = (t: string) => { let x = 2166136261; for (const c of t) x = Math.imul(x ^ c.charCodeAt(0), 16777619); return x >>> 0 }
  return [...items].sort((x, y) => h(seed + x.id) - h(seed + y.id))
}

function zones(current: string) {
  const all = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [current]
  return all.includes(current) ? all : [current, ...all]
}

function PodiumComparison({ picks, fans, votes = 0, actual, label }: { picks: string[]; votes?: number; fans?: { id: string; points: number }[]; actual: { id: string; points: number }[]; label: (id: string) => string }) {
  // Count fans who answered this podium question, including partial podiums.
  const ready = !!fans && fans.length > 0 && votes >= MIN_VOTES
  const top = ready ? fans!.slice(0, 3) : []
  const tied = ready && fans![0].points === fans![1]?.points
  const inReal = picks.filter(id => actual.some(r => r.id === id)).length
  const col = (title: string, rows: { id: string; tag?: string; note?: string }[]) => <div><h3>{title}</h3><ol>{rows.map((r, i) => <li key={r.id} data-match={picks.includes(r.id) && title !== 'Your podium'}><b>{r.tag ?? `P${i + 1}`}</b><span>{label(r.id)}</span>{r.note && <small>{r.note}</small>}</li>)}</ol></div>
  return <section className={styles.podiumComparison} aria-label="Your podium compared with the championship and the fans">
    <div className={styles.podiumScore}><b>{inReal}<small>/{picks.length}</small></b><span>of your picks made the<br />championship top three</span>{ready && <span className={styles.fanPick}>Fans’ P1 <strong>{tied ? 'Tied' : label(top[0].id)}</strong></span>}</div>
    <div className={styles.podiumColumns} data-cols={ready ? 3 : 2}>
      {col('Your podium', picks.map(id => ({ id })))}
      {col('Championship', actual.map(r => ({ id: r.id, note: `${r.points.toLocaleString('en-GB')} pts` })))}
      {ready && col('Fans’ vote', top.map((r, i) => ({ id: r.id, tag: `${fans!.some((o, j) => j < i && o.points === r.points) ? '=' : ''}P${fans!.findIndex(o => o.points === r.points) + 1}`, note: `${r.points.toLocaleString('en-GB')} vote pts` })))}
    </div>

  </section>
}

function Bars({ rows }: { rows: { label: string; value: number; mine: boolean }[] }) {
  const max = Math.max(...rows.map(r => r.value), 1)
  return <ul className={styles.bars}>{rows.map(r => <li key={r.label} data-mine={r.mine}><span>{r.label}</span><i style={{ width: r.value / max * 100 + '%' }} /><b>{r.value}</b></li>)}</ul>
}

function GradeReveal({ grades, fans, standings, highlight }: { grades: Record<string, number>; fans?: Record<string, number>; standings: { team: string; position: number }[]; highlight?: string }) {
  const [view, setView] = useState<'you' | 'fans'>('you'), hasFans = !!fans && Object.keys(fans).length > 0, shown = view === 'fans' && hasFans ? fans! : grades
  const avg = Object.entries(grades).reduce((s, [t, g]) => s + g - standingsGrade(standings.find(x => x.team === t)?.position ?? 6, standings.length), 0) / Math.max(Object.keys(grades).length, 1)
  return <>
    {hasFans && <Choice label="Whose grades" value={view} onChange={v => setView(v as 'you' | 'fans')} options={[{ id: 'you', label: 'Your grades' }, { id: 'fans', label: 'Fans’ average' }]} />}
    <Slope grades={shown} standings={standings} fans={view === 'fans' && hasFans} highlight={view === 'you' ? highlight : undefined} />
    {view === 'fans' && hasFans && <p className={styles.small}>Only teams graded by at least {MIN_VOTES} fans appear.</p>}
    <p className={styles.small}>On average you graded {Math.abs(avg).toFixed(1)} {avg >= 0 ? 'above' : 'below'} what the standings would give.</p>
  </>
}

const STATUS_SCENES: Record<string, { tile: number; line: string }> = {
  'Garage Exclusive': { tile: 0, line: 'Different questions. Same garage. That’s a long-term deal.' },
  'Under Investigation': { tile: 2, line: 'Top of your picks. Bottom of your patience.' },
  'Free Agent': { tile: 14, line: 'Your picks cross garage lines. No exclusive deal.' },
  'Flyaway Faithful': { tile: 4, line: 'Wrong time zone. Right obsession.' },
  'Chaos Contract': { tile: 3, line: 'You came for the racing. You stayed for the plot twists.' },
  'Sunday Seat': { tile: 5, line: 'See you on Sunday. The rest can wait.' },
  'Pit Wall Observer': { tile: 15, line: 'Not watching every lap. Still part of the conversation.' },
  'Flexible Contract': { tile: 1, line: 'No exclusive contract. F1 fits around you.' },
  'Contract Undisclosed': { tile: 6, line: 'Some things stay between you and the paddock.' },
}
const TYPE_SCENES: Record<FanTypeKey, number> = { loyalist: 7, chaos: 3, optimist: 12, tough: 13, neutral: 14, analyst: 8, owl: 4, underdog: 10, prophet: 9, heart: 11, mystery: 6 }

/** Original 3D object sprites; the status is always readable without the artwork. */
function FanSculpture({ tile }: { tile: number }) {
  return <div className={styles.sculptureStage} aria-hidden="true"><div className={styles.sculpture} data-tile={tile} style={{ backgroundPosition: `${tile % 4 * 100 / 3}% ${Math.floor(tile / 4) * 100 / 3}%` }} /></div>
}
function RelationshipReveal({ rel }: { rel: ReturnType<typeof relationship> }) {
  const scene = STATUS_SCENES[rel.f1] ?? STATUS_SCENES['Contract Undisclosed']
  return <div className={styles.relationshipReveal}>
    <FanSculpture tile={scene.tile} />
    <p className={styles.statusCaption} data-share-line>{scene.line}</p>
    <p className={styles.statusWhy}>{rel.f1Why}</p>
    {rel.team && rel.status && <p className={styles.statusTeam} style={{ '--status': teamColor(rel.team) } as CSSProperties}>
      <i aria-hidden="true" />{rel.status === rel.f1 ? 'Same deal with your team. ' : <>Team status: <b>{rel.status}</b>. </>}{rel.why}</p>}
  </div>
}

/** Turns the story card on screen into a 9:16 image, read from what the fan is looking at, in that card's colours. */
async function shareSlide(button: HTMLElement, id: string) {
  const slide = button.closest('section')?.querySelector('article')
  if (!slide) return
  const style = getComputedStyle(slide)
  const h2 = slide.querySelector('h2'), small = h2?.querySelector('small')?.textContent?.trim() ?? ''
  const big = (h2?.textContent ?? '').replace(small, '').trim()
  const tile = slide.querySelector<HTMLElement>('[data-tile]')?.dataset.tile
  const bg = style.backgroundColor === 'rgba(0, 0, 0, 0)' ? '#15151e' : style.backgroundColor
  const url = await drawSlideCard({ eyebrow: slide.querySelector('p')?.textContent ?? '', big, small, line: slide.querySelector('[data-share-line]')?.textContent ?? undefined, bg, fg: style.color, tile: tile === undefined ? undefined : Number(tile) })
  await shareImage(url, `fan-wrapped-2026-${id}.png`)
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/** You and your friend, pick by pick. */
function FriendTable({ rows }: { rows: FriendRow[] }) {
  return <table className={styles.friendTable}>
    <thead><tr><th scope="col"><span className={styles.srOnly}>Question</span></th><th scope="col">You</th><th scope="col">Friend</th></tr></thead>
    <tbody>{rows.map(r => <tr key={r.id} data-same={r.same}><th scope="row">{r.label}</th><td>{r.mine}</td><td>{r.theirs}{r.same && <b aria-label="match"> ✓</b>}</td></tr>)}</tbody>
  </table>
}

/** The last thing on the page: when the next season starts. */
function SignOff() {
  const days = daysUntil(NEXT_SEASON.date)
  const date = new Date(NEXT_SEASON.date + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })
  return <aside className={styles.signOff} aria-label="Next season">
    <b>See you on the grid.</b>
    <span>{NEXT_SEASON.year} starts in {NEXT_SEASON.place} on {date}.</span>
    <strong>{days ? <>{days}<small>{days === 1 ? 'day' : 'days'} to go</small></> : 'Lights out today'}</strong>
  </aside>
}

/** A headline number that counts up as its card arrives; static for reduced motion. */
function CountUp({ to }: { to: number }) {
  const reduced = useSyncExternalStore(noMotion, () => window.matchMedia('(prefers-reduced-motion: reduce)').matches, () => false)
  const [n, setN] = useState(0)
  useEffect(() => {
    if (reduced || to <= 0) return
    let frame = 0
    const start = performance.now(), ms = Math.min(1100, 400 + to * 12)
    const tick = (t: number) => { const k = Math.min(1, (t - start) / ms); setN(Math.round(to * (1 - (1 - k) ** 3))); if (k < 1) frame = requestAnimationFrame(tick) }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [to, reduced])
  return <span aria-label={String(to)}><span aria-hidden="true">{reduced || to <= 0 ? to : n}</span></span>
}

const noMotion = (cb: () => void) => { const m = window.matchMedia('(prefers-reduced-motion: reduce)'); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb) }

/** The chequered flag: a short lights-out build-up, then the type and a 9:16 poster (with a 4:5 version for feeds). */
function FanTypeReveal({ main, dash, typeColor, share, story, note, metrics, children }: { main: FanTypeResult; dash?: FanTypeResult; typeColor: string; share: () => Promise<string>; story: () => Promise<string>; note?: string; metrics: { value: string; label: string }[]; children: ReactNode }) {
  const reduced = useSyncExternalStore(noMotion, () => window.matchMedia('(prefers-reduced-motion: reduce)').matches, () => false)
  const [built, setBuilt] = useState(false)
  const ready = built || reduced
  useEffect(() => { const t = window.setTimeout(() => setBuilt(true), 1400); return () => window.clearTimeout(t) }, [])
  const posterDialog = useRef<HTMLDialogElement>(null)
  const [sizes, setSizes] = useState(false)  // "Share image" opens into its two sizes
  const [url, setUrl] = useState<string | null>(null), [card, setCard] = useState<string | null>(null), [failed, setFailed] = useState(false)
  const key = main.key + (dash?.key ?? '')
  useEffect(() => {
    if (!ready) return
    let live = true
    const made: string[] = []
    const keep = (set: (u: string) => void) => (u: string) => { made.push(u); if (live) set(u) }
    story().then(keep(setUrl)).catch(() => { if (live) setFailed(true) })
    share().then(keep(setCard)).catch(() => { /* the poster still works without the 4:5 version */ })
    return () => { live = false; made.forEach(u => URL.revokeObjectURL(u)) }
  }, [ready, key]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!ready) return <section className={`${styles.card} ${styles.building}`} aria-live="polite">
    <p className={styles.eyebrow}>THE CHEQUERED FLAG</p>
    <p className={styles.buildingText}>Calculating your fan type…</p>
    <div className={styles.lights} aria-hidden="true">{[0, 1, 2, 3, 4].map(i => <i key={i} style={{ animationDelay: `${i * 0.22}s` }} />)}</div>
  </section>
  return <section className={`${styles.card} ${styles.finish}`} aria-labelledby="fan-type" style={{ '--type': typeColor } as CSSProperties}>
    <div className={styles.typeBlock}>
      <p className={styles.eyebrow}>YOUR FAN TYPE</p>
      <h2 id="fan-type" className={styles.title} style={{ fontSize: `clamp(26px, ${170 / main.title.length}cqw, 128px)` }}>{main.title}</h2>
      <div className={styles.identityRow}><FanSculpture tile={TYPE_SCENES[main.key]} /><div><p className={styles.lede}>{main.line}</p>
      {dash && <p className={styles.typeMix}>With a dash of <b>{dash.title}</b>.</p>}
      {note && <p className={styles.typeMix}>{note}</p>}</div></div>
      {metrics.length > 0 && <dl className={styles.identityMetrics}>{metrics.map(metric => <div key={metric.label}><dt>{metric.label}</dt><dd>{metric.value}</dd></div>)}</dl>}
    </div>
    <figure className={styles.posterPreview}>
      {url ? <>
        <button type="button" className={styles.posterOpen} onClick={() => posterDialog.current?.showModal()}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a local canvas export */}
          <img src={url} alt="" width={108} height={192} />
          <span><b>Your 2026 poster</b><span>Tap to see it ↗</span></span>
        </button>
        <dialog ref={posterDialog} className={styles.posterDialog} aria-label="Your Fan Wrapped poster">
          <button type="button" className={styles.closePoster} onClick={() => posterDialog.current?.close()}>Close poster ×</button>
          {/* eslint-disable-next-line @next/next/no-img-element -- a local canvas export */}
          <img src={url} alt={`Your Fan Wrapped poster: ${main.title}`} width={1080} height={1920} />
        </dialog>
      </> : <p role="status">{failed ? 'Couldn’t draw the poster. Please try again later.' : 'Drawing your poster…'}</p>}
      <figcaption className={styles.posterSaves}>
        {sizes ? <>
          <button type="button" className={styles.primary} disabled={!url} onClick={() => url && shareImage(url, 'fan-wrapped-2026-story.png')}>Story <small>9:16</small></button>
          <button type="button" className={styles.primary} disabled={!card} onClick={() => card && shareImage(card, 'fan-wrapped-2026-post.png')}>Post <small>4:5</small></button>
        </> : <button type="button" className={styles.primary} onClick={() => setSizes(true)}><Share2 size={16} /> Share image</button>}
        <button type="button" className={styles.primary} disabled={!url} onClick={() => url && savePoster(url, 'fan-wrapped-2026-poster.png')}><Download size={16} /> Save my poster</button>
      </figcaption>
    </figure>
    {children}
  </section>
}
