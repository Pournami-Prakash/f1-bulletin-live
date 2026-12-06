'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent } from 'react'
import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Copy, ListMusic, RotateCcw, X } from 'lucide-react'
import { type Card, type WrappedStoryDriver, type WrappedRound } from '@/lib/wrapped'
import { seasonMetrics } from '@/lib/wrapped-metrics'
import { shareSiteUrl } from '@/lib/site-metadata'
import { Chapter } from './WrappedChapters'
import { SeasonCircumstances } from './fans/widgets'
import type { FanDriver } from '@/lib/fan-wrapped'
import styles from './wrapped.module.css'

type Props = {
  driver: WrappedStoryDriver
  cards: Card[]
  color: string
  names: Record<string, string>
  rounds: WrappedRound[]
  rivalHref: string | null
  draft: boolean
  setbacks?: FanDriver['setbacks']
}

const ACTS = ['THE OPENING LAP', 'THE DEEP CUTS', 'THE ENCORE']
const TITLES: Record<string, string> = {
  title: 'Your 2026', 'number-one': 'Your best stat', oddity: 'The stat nobody noticed',
  numbers: 'Your numbers', genre: 'Your driving style', high: 'Your best Sunday',
  'turning-point': 'The plot twist', garage: 'You vs your teammate',
  rival: 'Your rival', model: 'You proved us wrong', 'what-if': 'The one that got away', poster: 'Keep your season',
}
const TONES: Record<string, string> = {
  title: 'acid', 'number-one': 'lilac', oddity: 'coral', numbers: 'ink', genre: 'coral',
  high: 'acid', garage: 'paper', rival: 'lilac', model: 'ink', 'what-if': 'paper',
  'turning-point': 'coral', poster: 'acid',
}
const subscribe = () => () => {}

export default function WrappedStory(props: Props) {
  const { driver, cards, color, draft, names } = props
  const ready = useSyncExternalStore(subscribe, () => true, () => false)
  const [index, setIndex] = useState(0)
  const [direction, setDirection] = useState(1)
  const [instant, setInstant] = useState(false)
  const [receipts, setReceipts] = useState(false)
  const [reportNote, setReportNote] = useState('')
  const [tracklist, setTracklist] = useState(false)
  const reducedMotion = useReducedMotion()
  const pointer = useRef<{ id: number; x: number; y: number; time: number } | null>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const receiptRef = useRef<HTMLButtonElement>(null)
  const receiptPanelRef = useRef<HTMLElement>(null)
  const tracklistPanelRef = useRef<HTMLDivElement>(null)
  const tracklistControlRef = useRef<HTMLButtonElement>(null)
  const card = cards[index]
  // Fan Wrapped links here with #setbacks: open the complete tally's receipts, where the evidence lives.
  useEffect(() => {
    if (window.location.hash !== '#setbacks') return
    const at = cards.findIndex(c => c.id === 'numbers')
    if (at < 0) return
    const t = window.setTimeout(() => { setIndex(at); setReceipts(true) }, 0)
    return () => window.clearTimeout(t)
  }, [cards])
  useEffect(() => {
    if (receipts) receiptPanelRef.current?.focus()
    if (tracklist) tracklistPanelRef.current?.focus()
  }, [receipts, tracklist])
  const goTo = useCallback((next: number, keyboard = false) => {
    setDirection(next >= index ? 1 : -1)
    setInstant(keyboard)
    setIndex(Math.max(0, Math.min(cards.length - 1, next)))
    setReceipts(false)
    setReportNote('')
    setTracklist(false)
    stageRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
  }, [index, cards.length])

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      if (event.target instanceof HTMLElement && event.target.closest('input, select, textarea, [contenteditable="true"]')) return
      if (event.key === 'Escape' && (receipts || tracklist)) {
        event.preventDefault()
        if (tracklist) tracklistControlRef.current?.focus()
        else receiptRef.current?.focus()
        setReceipts(false)
        setTracklist(false)
        return
      }
      if (receipts || tracklist) return
      if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
        event.preventDefault()
        goTo(event.key === 'Home' ? 0 : event.key === 'End' ? cards.length - 1 : index + (event.key === 'ArrowRight' ? 1 : -1), true)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [index, goTo, receipts, tracklist, cards.length])

  function pointerDown(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.pointerType === 'mouse' || receipts || tracklist || (e.target as HTMLElement).closest('button,a,input,select,label')) return
    pointer.current = { id: e.pointerId, x: e.clientX, y: e.clientY, time: performance.now() }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function pointerUp(e: PointerEvent<HTMLDivElement>) {
    const start = pointer.current
    pointer.current = null
    if (!start || start.id !== e.pointerId) return
    const dx = e.clientX - start.x, dy = e.clientY - start.y
    const velocity = Math.abs(dx) / Math.max(performance.now() - start.time, 1)
    if (Math.abs(dx) > Math.abs(dy) * 1.5 && (Math.abs(dx) > 55 || (Math.abs(dx) > 22 && velocity > .35))) goTo(index + (dx < 0 ? 1 : -1))
  }

  if (!card) return null
  const mate = [...driver.garage].sort((a,b)=>b.shared-a.shared)[0]
  return <main id="main-content" className={styles.storyShell} style={{ '--team': color } as CSSProperties}>
    <header className={styles.storyHeader}>
      <Link href="/wrapped" className={styles.storyBack} aria-label="Back to all driver stories"><ArrowLeft size={17} /><span>The whole grid</span></Link>
      <Link href="/wrapped" className={styles.wrappedWordmark}>F1 BULLETIN <span>WRAPPED ’26 ↗</span></Link>
      <button type="button" ref={tracklistControlRef} className={styles.tracklistButton} aria-expanded={tracklist} onClick={() => { setTracklist(p => !p); setReceipts(false) }}><ListMusic size={17} /><span>Tracklist</span></button>
    </header>
    <h1 className={styles.srOnly}>{driver.name} · F1 Wrapped 2026</h1>
    <div className={styles.storyLayout}>
      <aside className={styles.storyAside}>
        <p className={styles.eyebrow}>2026 DRIVER EDITION</p>
        <p className={styles.asideName}>{driver.name}</p>
        <p className={styles.asideTeam}><i />{driver.teams.join(' / ')}</p>
        <p className={styles.asideIntro}>One season.<br />All the plot twists.</p>
        <nav className={styles.chapterNav} aria-label="Story chapters">{cards.map((c, i) => <button key={c.id} type="button" aria-current={i === index ? 'step' : undefined} onClick={e => goTo(i, e.detail === 0)}><span>{String(i + 1).padStart(2, '0')}</span>{TITLES[c.id] ?? c.kicker}{i < index && <Check size={12} />}</button>)}</nav>
        <p className={styles.asideCoverage}>R1–{Math.max(...props.rounds.map(r => r.round), 1)} in the mix{draft ? ' · Draft editorial' : ''}<br />Real race data. Receipts included.</p>
      </aside>
      <section className={styles.player} aria-label={driver.name + ' Wrapped story'}>
        <nav className={styles.chapterTabs} aria-label="Jump to a chapter">{cards.map((c,i)=><button key={c.id} type="button" aria-label={'Chapter '+(i+1)+': '+(TITLES[c.id]??c.kicker)} aria-current={i===index?'step':undefined} onClick={e=>goTo(i,e.detail===0)}><b>{String(i+1).padStart(2,'0')}</b><span>{TITLES[c.id]??c.kicker}</span></button>)}</nav>
        <div className={styles.playerMeta}><span>{String(index + 1).padStart(2, '0')} / {String(cards.length).padStart(2, '0')} <i>—</i> {ACTS[card.act - 1]}</span><span>{driver.code} / 2026</span></div>
        <div className={styles.stage} ref={stageRef} onPointerDown={pointerDown} onPointerUp={pointerUp} onPointerCancel={() => { pointer.current = null }}>
          {tracklist ? <div className={styles.tracklistPanel} ref={tracklistPanelRef} tabIndex={-1}><div><p className={styles.chapterEyebrow}>Your season’s tracklist</p><button type="button" className={styles.iconButton} aria-label="Close tracklist" onClick={() => { setTracklist(false); tracklistControlRef.current?.focus() }}><X size={20} /></button></div><h2>SKIP TO<br />THE GOOD BIT.</h2><ol>{cards.map((c, i) => <li key={c.id}><button type="button" onClick={e => goTo(i, e.detail === 0)}><span>{String(i + 1).padStart(2, '0')}</span>{TITLES[c.id] ?? c.kicker}<ArrowUpRight size={17} /></button></li>)}</ol></div>
          : <div className={styles.cardMount}>
            <motion.article key={card.id} className={styles.storyCard} data-tone={TONES[card.id] ?? 'paper'} data-chapter={card.id}
              custom={direction} initial={{ opacity: 1, x: instant || reducedMotion ? 0 : direction * 10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: instant || reducedMotion ? 0 : .18, ease: [.22, 1, .36, 1] }}
              aria-label={'Chapter ' + (index + 1) + ': ' + (TITLES[card.id] ?? card.kicker)} inert={receipts}>
              <div className={styles.cardIdentity}><span>F1B / WRAPPED 2026</span><span className={styles.claimTag}>{card.claim}</span></div>
              <div className={styles.chapterContent}><Chapter {...props} card={card} /></div>
              <div className={styles.cardSignature}><span>{driver.name}</span><span>2026 · R1–{Math.max(...props.rounds.map(r=>r.round),1)}</span></div>
            </motion.article>
          </div>}
          {receipts && <section className={styles.receiptPanel} ref={receiptPanelRef} tabIndex={-1} aria-labelledby="receipt-title"><div className={styles.receiptTop}><span>{card.claim} / THE RECEIPTS</span><button type="button" className={styles.iconButton} aria-label="Close receipts" onClick={() => { setReceipts(false); receiptRef.current?.focus() }}><X size={20} /></button></div><h2 id="receipt-title">Behind this chapter.</h2><p>{card.receipt}</p>
            <p className={styles.micro}>{driver.summary.starts} GP starts in this driver’s sample. Sprint results are excluded from GP win, lap and finish measures. Championship points include sprints.</p>
            {(card.id==='number-one'||card.id==='title')&&<dl className={styles.receiptStats}>{driver.number_one.slice(0,5).map(m=><div key={m.metric}><dt>#{m.rank}{m.tied?'=':''} · {m.label}</dt><dd>{m.value.toLocaleString('en-GB',{maximumFractionDigits:1})} {m.unit} · {m.of} eligible · sample {m.sample??'not stated'}</dd></div>)}</dl>}
            {card.id==='garage'&&driver.garage.map(m=><div key={m.teammate+m.team} className={styles.receiptMatchup}><h3>{names[m.teammate]??m.teammate} · {m.team}</h3><p>{m.shared} shared starts. Qualifying {m.quali.join('–')}; both classified {m.race_both_classified.join('–')}; GP + sprint points {m.points.join('–')}.{m.median_quali_gap_ms!==null?' Median qualifying gap: '+m.median_quali_gap_ms+' ms.':''}</p></div>)}
            {card.id==='genre'&&<p className={styles.micro}>{driver.genre.map(g=>g.label+': '+(g.value??'unavailable')+' (raw measure)').join(' · ')}. Qualifying and finish comparisons use only classified cars.</p>}
            {card.id==='rival'&&driver.rival&&<p className={styles.micro}>Shared starts: {driver.rival.shared}. Finished ahead: {driver.rival.finished_ahead.join('–')}. Qualifying: {driver.rival.quali.join('–')}. Laps ahead: {driver.rival.laps_ahead.join('–')}. Adjacent positions do not establish physical proximity.</p>}
            {card.id==='model'&&<div className={styles.receiptRaceList}>{driver.model.series.map(p=><p key={p.round}>R{p.round}: model P{p.predicted??'—'}, result P{p.finish??'—'} ({p.status}). {p.live?'Pre-race record':'Historical replay'}.</p>)}</div>}
            {(card.id==='numbers'||card.id==='what-if')&&props.setbacks&&<section className={styles.receiptSetbacks} id="setbacks" aria-labelledby="setbacks-title"><h3 id="setbacks-title">Setbacks and context, race by race</h3><SeasonCircumstances drivers={[{ code: driver.code, name: driver.name, setbacks: props.setbacks }]} race={r => props.rounds.find(x => x.round === r)?.name ?? `Round ${r}`} /></section>}
            {card.id==='numbers'&&<><dl className={styles.receiptStats}>{seasonMetrics(driver).map(m=><div key={m.label}><dt>{m.label}</dt><dd>{m.value}</dd></div>)}</dl>{mate&&<p className={styles.micro}>Main teammate qualifying head-to-head: {mate.quali.join('–')}. Median qualifying gap: {mate.median_quali_gap_ms===null?'unavailable':mate.median_quali_gap_ms+' ms'}.</p>}</>}
            <div className={styles.receiptSource}><span>THE COVERAGE</span><p>{props.rounds.length} Grands Prix · 2026. Championship points include sprints. Lap-based measures use Grands Prix.</p><a href="https://api.jolpi.ca/ergast/f1/" target="_blank" rel="noreferrer">Results source: Jolpica F1 API <ArrowUpRight size={15} /></a></div><p className={styles.micro}>Editorial is interpretation. Model cards can include historical replays. Neither is an official driver rating.</p><button type="button" className={`${styles.errorLink} ${styles.copyReport}`} onClick={async () => {
              const details = `F1 Bulletin Wrapped 2026\nDriver: ${driver.name} (${driver.code})\nChapter: ${TITLES[card.id] ?? card.id} (${card.id})\n${shareSiteUrl}/wrapped/${driver.slug}`
              try { await navigator.clipboard.writeText(details); setReportNote('Chapter details copied. Include them when you share feedback.') }
              catch { setReportNote(`Mention ${driver.code} / ${card.id} when sharing feedback.`) }
            }}>Spot an error? Copy chapter details <Copy size={14}/></button><p className={styles.micro} role="status">{reportNote}</p></section>}
        </div>
        <div className={styles.transport}>
          <button type="button" className={styles.previous} aria-label="Previous chapter" disabled={index === 0} onClick={e => goTo(index - 1, e.detail === 0)}><ArrowLeft size={19} /></button>
          <button type="button" ref={receiptRef} className={styles.receiptButton} aria-expanded={receipts} onClick={() => { setReceipts(p => !p); setTracklist(false) }}>{receipts ? 'Back to the story' : 'Show the receipts'}<ArrowUpRight size={14} /></button>
          <button type="button" className={styles.next} disabled={!ready} onClick={e => goTo(index === cards.length - 1 ? 0 : index + 1, e.detail === 0)}>{index === 0 ? 'Let’s go' : index === cards.length - 1 ? 'Play it again' : 'Next chapter'}{index === cards.length - 1 ? <RotateCcw size={17} /> : <ArrowRight size={19} />}</button>
        </div>
        <p className={styles.playerHint}><span>Explore chapters · Use ← →</span><span>{draft ? 'DRAFT EDITORIAL · ' : ''}{props.rounds.length} GP SNAPSHOT / 2026</span></p>
      </section>
    </div>
  </main>
}
