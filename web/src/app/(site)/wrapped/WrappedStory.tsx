'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { CIRCUITS } from '@/components/circuit_paths'
import { circuitOutlineName, ordinal, shapeLine, type Card, type ModelPoint, type ShapePoint } from '@/lib/wrapped'
import styles from './wrapped.module.css'

type Props = {
  name: string
  code: string
  team: string
  color: string
  cards: Card[]
  shape: ShapePoint[]
  model: ModelPoint[]
  circuits: Record<number, string>
  highRound: number | null
}

const W = 300, H = 120

function SeasonShape({ shape, color }: { shape: ShapePoint[]; color: string }) {
  const pts = shapeLine(shape)
  const n = Math.max(pts.length - 1, 1)
  const x = (i: number) => 6 + (i / n) * (W - 12)
  const y = (p: number) => 8 + ((p - 1) / 21) * (H - 16)
  const segments: string[] = []
  let current = ''
  pts.forEach((p, i) => {
    if (p.finish === null) { if (current) segments.push(current); current = ''; return }
    current += `${current ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.finish).toFixed(1)}`
  })
  if (current) segments.push(current)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={styles.viz} role="img" aria-label="Finishing position in every Grand Prix; gaps are races not finished">
      <line x1={6} x2={W - 6} y1={y(1)} y2={y(1)} className={styles.vizGuide} />
      <line x1={6} x2={W - 6} y1={y(10)} y2={y(10)} className={styles.vizGuide} strokeDasharray="3 4" />
      <text x={W - 6} y={y(1) - 2} textAnchor="end" className={styles.vizLabel}>P1</text>
      <text x={W - 6} y={y(10) - 2} textAnchor="end" className={styles.vizLabel}>P10</text>
      {segments.map((d, i) => <path key={i} d={d} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />)}
      {pts.map((p, i) => p.finish === null
        ? <circle key={i} cx={x(i)} cy={H - 4} r={2.5} className={styles.vizDnf}><title>{`Round ${p.round}: not finished`}</title></circle>
        : <circle key={i} cx={x(i)} cy={y(p.finish)} r={2.5} fill={color}><title>{`Round ${p.round}: ${ordinal(p.finish)}`}</title></circle>)}
    </svg>
  )
}

function Expectation({ model, color }: { model: ModelPoint[]; color: string }) {
  const n = Math.max(model.length - 1, 1)
  const x = (i: number) => 6 + (i / n) * (W - 12)
  const y = (p: number) => 8 + ((Math.min(p, 22) - 1) / 21) * (H - 16)
  const line = (key: 'predicted' | 'finish') => model
    .map((p, i) => (p[key] ? `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p[key]!).toFixed(1)}` : ''))
    .join('').replace(/^L/, 'M')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={styles.viz} role="img" aria-label="Our predicted position against the actual result, every round">
      <path d={line('predicted')} fill="none" className={styles.vizExpected} strokeWidth={1.5} strokeDasharray="4 3" />
      <path d={line('finish')} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" />
      <text x={6} y={H - 2} className={styles.vizLabel}>— actual · - - expected</text>
    </svg>
  )
}

function Outline({ name, color }: { name: string; color: string }) {
  const c = CIRCUITS.find(x => x.name === name)
  if (!c) return null
  return (
    <svg viewBox={`0 0 ${c.vw} ${c.vh}`} className={styles.outline} aria-hidden="true">
      <path d={c.d} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
    </svg>
  )
}

export default function WrappedStory({ name, code, team, color, cards, shape, model, circuits, highRound }: Props) {
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [listView, setListView] = useState(false)
  const go = useCallback((step: number) => {
    setFlipped(false)
    setIndex(i => Math.min(cards.length - 1, Math.max(0, i + step)))
  }, [cards.length])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (listView) return
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, listView])

  const render = (card: Card, i: number, inList = false) => {
    const isFlipped = !inList && flipped && i === index
    const outline = card.id === 'high' && highRound ? circuitOutlineName(circuits[highRound] ?? '') : null
    return (
      <article key={card.id} className={styles.card} style={{ '--team': color } as React.CSSProperties}
        aria-roledescription="card" aria-label={`${i + 1} of ${cards.length}: ${card.kicker}`}>
        <header className={styles.cardTop}>
          <span className={styles.claim} data-claim={card.claim}>{card.claim}</span>
          <span className={styles.who}>{name} · {code}</span>
        </header>
        {isFlipped ? (
          <div className={styles.receipt}>
            <p className={styles.kicker}>How we got this</p>
            <p>{card.receipt}</p>
            <p className={styles.small}>Source: F1 Bulletin race data, 2026, checked against the Jolpica F1 API.</p>
          </div>
        ) : (
          <div className={styles.cardBody}>
            <p className={styles.kicker}>{card.kicker}</p>
            {card.big && <p className={styles.big}>{card.big}</p>}
            <p className={styles.line}>{card.line}</p>
            {card.detail && <p className={styles.detail}>{card.detail}</p>}
            {outline && <Outline name={outline} color={color} />}
            {card.id === 'model' && <Expectation model={model} color={color} />}
            {card.id === 'poster' && <SeasonShape shape={shape} color={color} />}
          </div>
        )}
        <footer className={styles.cardFoot}>
          <span>f1bulletin · Wrapped 2026</span>
          {!inList && <button type="button" className={styles.flip} onClick={e => { e.stopPropagation(); setFlipped(f => !f) }}
            aria-pressed={isFlipped}>{isFlipped ? 'Back' : 'Receipts'}</button>}
        </footer>
      </article>
    )
  }

  if (listView) return (
    <div className={styles.list}>
      <button type="button" className={styles.toggle} onClick={() => setListView(false)}>Back to the story</button>
      {cards.map((c, i) => render(c, i, true))}
    </div>
  )

  return (
    <div className={styles.story}>
      <div className={styles.progress} aria-hidden="true">
        {cards.map((c, i) => <span key={c.id} data-done={i <= index} />)}
      </div>
      <div className={styles.stage}>
        <button type="button" className={styles.tapPrev} onClick={() => go(-1)} aria-label="Previous card" disabled={index === 0} />
        {render(cards[index], index)}
        <button type="button" className={styles.tapNext} onClick={() => go(1)} aria-label="Next card" disabled={index === cards.length - 1} />
      </div>
      <p className={styles.hint} aria-live="polite">{index + 1} / {cards.length} · tap the sides or use ← →</p>
      <div className={styles.actions}>
        <button type="button" className={styles.toggle} onClick={() => setListView(true)}>See every card</button>
        <Link href="/wrapped" className={styles.toggle}>Pick another driver</Link>
        <span className={styles.teamTag} style={{ borderColor: color }}>{team}</span>
      </div>
    </div>
  )
}
