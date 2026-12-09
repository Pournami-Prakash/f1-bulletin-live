'use client'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, ArrowUpRight, Download, Share2 } from 'lucide-react'
import { surname, teamColor } from '@/lib/wrapped'
import { holders, recordsSummary, roundsLed, type SeasonStory } from '@/lib/season-wrapped'
import { Pic } from '../fans/widgets'
import { drawSlideCard, savePoster, shareImage } from '../fans/fanPoster'
import { drawSeasonPoster, inkOn, SEASON_URL } from './seasonPoster'
import fan from '../fans/fan.module.css'
import styles from './season.module.css'

type Card = { id: string; tone: string; eyebrow: string; big: ReactNode; line?: ReactNode; body?: ReactNode }
const fmt = (n: number) => n.toLocaleString('en-GB')
const short = (name: string) => name.replace(/ Grand Prix$/, ' GP')

export default function SeasonWrapped({ s }: { s: SeasonStory }) {
  const [card, setCard] = useState(0)
  const slide = useRef<HTMLElement>(null)
  const c = s.champion, n = s.numbers, colour = teamColor(c.team)
  const race = (round: number) => s.races.find(r => r.round === round)
  const led = roundsLed(s), records = recordsSummary(s)

  const cards: Card[] = [
    { id: 'open', tone: 'ink', eyebrow: `Formula 1 · ${s.season}`, big: <>The {s.season} season<small>in {n.races} races</small></>,
      line: `${n.winners} different winners, ${n.poleSitters} different pole-sitters and one champion. Here’s how it went.` },
    { id: 'champion', tone: 'team', eyebrow: 'World champion', big: <>{surname(c.name)}<small>{fmt(c.points)} points</small></>,
      line: `${c.margin} points clear of ${surname(c.runnerUp.name)}. ${c.wins} wins, ${c.podiums} podiums and ${c.poles} poles in the ${c.team}.`,
      body: <ol className={styles.podium} aria-label="Drivers’ championship top three">{s.podium.map((d, i) => <li key={d.code}><b>{i + 1}</b><span>{d.name}</span><i>{fmt(d.points)}</i></li>)}</ol> },
    { id: 'title-race', tone: 'ink', eyebrow: 'The title race', big: <>{led} of {n.races}<small>rounds with {surname(c.name)} ahead</small></>,
      line: 'Grand Prix points, added up race by race. Sprint points aren’t in the chart.',
      body: <TitleRace s={s} /> },
    ...(s.teams.length ? [{ id: 'teams', tone: 'paper', eyebrow: 'The teams’ title', big: <>{s.teams[0].team}<small>{fmt(s.teams[0].points)} points</small></>,
      line: s.teams[1] ? `${fmt(s.teams[0].points - s.teams[1].points)} points clear of ${s.teams[1].team}.${s.teams.at(-1)!.points === 0 ? ` ${s.teams.at(-1)!.team} didn’t score.` : ''}` : undefined,
      body: <TeamBars teams={s.teams} /> }] : []),
    { id: 'numbers', tone: 'yellow', eyebrow: 'The season in numbers', big: <>{fmt(n.laps)}<small>racing laps</small></>,
      line: `About ${fmt(n.km)} km and ${n.hours} hours of racing.`,
      body: <dl className={styles.numbers}>{([[n.races, 'races'], [n.winners, 'winners'], [n.poleSitters, 'pole-sitters'], [n.leadChanges, 'lead changes'], [n.safetyCarLaps, 'safety-car laps'], [n.passes ?? c.margin, n.passes !== null ? 'on-track passes' : 'point title margin']] as const).map(([v, l]) => <div key={l}><dd>{fmt(v)}</dd><dt>{l}</dt></div>)}</dl> },
    { id: 'winners', tone: 'paper', eyebrow: 'Every race winner', big: <>{n.winners} winners<small>in {n.races} races</small></>,
      line: `${surname(c.name)} won ${c.wins} of them.`,
      body: <ol className={styles.winners} aria-label="Race winners by round">{s.races.map(r => { const bg = r.winner ? teamColor(r.winner.team) : '#888888'; return <li key={r.round} style={{ background: bg, color: inkOn(bg) } as CSSProperties} title={`${r.name}: ${r.winner?.name ?? 'no classified winner'}`}><small>R{r.round}</small><b>{r.winner?.code ?? '—'}</b><span className={styles.srOnly}>{r.name}: {r.winner?.name ?? 'no classified winner'}</span></li> })}</ol> },
    ...(s.leaders.length ? [{ id: 'records', tone: 'lilac', eyebrow: 'The record holders', big: <>{records.big}<small>{records.small}</small></>,
      line: records.line,
      body: <ul className={fan.storyList}>{s.leaders.map(l => <li key={l.label}><span>{l.label}</span><b>{holders(l.drivers)} · {l.value}</b></li>)}</ul> }] : []),
    ...s.moments.map((m, i) => ({ id: `moment-${m.id}`, tone: ['mint', 'red', 'orange', 'night'][i % 4], eyebrow: m.kicker, big: m.big, line: m.line,
      body: <div className={styles.split}><Pic src={m.image} className={fan.storyPic} /><div>
        {m.rows && <ol className={styles.arc}>{m.rows.map(r => <li key={r.round}><small>{short(race(r.round)?.name ?? `Round ${r.round}`)}</small><b>{r.stat}</b><span>{r.text}</span></li>)}</ol>}
        {m.passes !== null && <><dl className={styles.numbers}>{([...(m.big.includes('overtakes') ? [] : [[m.passes, 'on-track passes']]), ...(m.leadChanges !== null ? [[m.leadChanges, 'lead changes']] : []), ...(n.passes !== null ? [[Math.round(n.passes / n.races), 'a race, on average']] : [])] as [number, string][]).map(([v, l]) => <div key={l}><dd>{fmt(v)}</dd><dt>{l}</dt></div>)}</dl>
          <p className={fan.storyNote}>Passes counted from each lap’s running order, pit stops left out.</p></>}</div></div> })),
    ...(s.surprise ? [{ id: 'surprise', tone: 'lilac', eyebrow: 'Didn’t see that coming', big: s.surprise.stat, line: `${s.surprise.label}.`, body: <div className={styles.split}><Pic src={s.surprise.picture} className={fan.storyPic} /><div><p className={fan.storyNote}>{s.surprise.line}</p></div></div> }] : []),
    ...(s.letdowns.length ? [{ id: 'letdowns', tone: 'night', eyebrow: 'The letdowns', big: s.letdowns[0].stat, line: `${s.letdowns[0].label}.`,
      body: <div className={styles.split}><Pic src={s.letdowns[0].picture} className={fan.storyPic} /><div><p className={fan.storyNote}>{s.letdowns[0].line}</p><ul className={fan.storyList}>{s.letdowns.slice(1).map(l => <li key={l.id}><span>{l.label}</span><b>{l.stat}</b></li>)}</ul></div></div> }] : []),
    ...(s.unofficial.length ? [{ id: 'unofficial', tone: 'mint', eyebrow: 'Unofficial champions', big: <>{s.unofficial.length} more<small>champions</small></>,
      line: 'The points table has one winner. These have five.',
      body: <><ul className={fan.storyList}>{s.unofficial.map(u => <li key={u.title}><span>{u.title}</span><b>{surname(u.driver.name)}</b></li>)}</ul>
        <Link className={fan.action} href="/wrapped/championships">How they’re scored <ArrowUpRight size={15} /></Link></> }] : []),
  ]

  const toCard = (i: number) => { setCard(Math.max(0, Math.min(i, cards.length))); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  useEffect(() => { slide.current?.focus({ preventScroll: true }) }, [card])

  let body: ReactNode
  if (card < cards.length) {
    const k = cards[card]
    body = <section className={fan.story} aria-roledescription="story" aria-label={`F1 Wrapped ${s.season}`}>
      <article ref={slide} key={k.id} className={fan.storySlide} data-chapter={k.id} data-tone={k.tone} aria-live="polite" tabIndex={0}
        onKeyDown={e => { if ((e.target as HTMLElement).closest('a,button')) return; if (e.key === 'ArrowRight') toCard(card + 1); if (e.key === 'ArrowLeft') toCard(card - 1) }}>
        <p className={fan.storyEyebrow}>{k.eyebrow}</p>
        <h2 className={fan.storyBig}>{k.big}</h2>
        {k.line && <p className={fan.storyLine} data-share-line>{k.line}</p>}
        {k.body && <div className={fan.storyBody}>{k.body}</div>}
      </article>
      <div className={fan.storyNav}>
        <button type="button" className={fan.icon} aria-label="Previous" disabled={card === 0} onClick={() => toCard(card - 1)}><ArrowLeft size={18} /></button>
        <span><span className={fan.navWord}>Chapter </span>{card + 1} of {cards.length + 1}</span>
        <button type="button" className={fan.icon} aria-label="Share this card" onClick={() => shareCard(slide.current, k.id, s.season)}><Share2 size={17} /></button>
        <button type="button" className={fan.primary} onClick={() => toCard(card + 1)}>{card === cards.length - 1 ? 'The poster' : 'Next'} <ArrowRight size={18} /></button>
      </div>
    </section>
  } else body = <Finale s={s} again={() => toCard(0)} />

  return <main id="main-content" className={fan.shell} data-phase="story" style={{ '--team': colour } as CSSProperties}>
    <header className={fan.header}><Link href="/wrapped" className={fan.back}><ArrowLeft size={16} /> Driver Wrapped</Link><span>F1 WRAPPED ’{String(s.season).slice(2)}</span></header>
    {body}
  </main>
}

/** Running Grand Prix points for the top four, one line each; the champion's line is drawn last, on top. */
function TitleRace({ s }: { s: SeasonStory }) {
  const w = 600, h = 260, pad = { l: 34, r: 92, t: 10, b: 24 }
  const rows = s.titleRace.drivers.map(d => ({ d, pts: s.titleRace.totals[d.code] ?? [] }))
  const rounds = Math.max(...rows.map(r => r.pts.length), 1), max = Math.max(...rows.flatMap(r => r.pts), 1)
  const x = (i: number) => pad.l + i / Math.max(rounds - 1, 1) * (w - pad.l - pad.r)
  const y = (v: number) => h - pad.b - v / max * (h - pad.t - pad.b)
  // A teammate of a driver higher in the standings gets a dashed line in the same team colour.
  const dashed = new Set(rows.filter((r, i) => rows.slice(0, i).some(o => o.d.team === r.d.team)).map(r => r.d.code))
  const ends = rows.map(r => ({ ...r, y: y(r.pts.at(-1) ?? 0) })).sort((a, b) => a.y - b.y)
  for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 18)  // labels never overlap
  return <figure className={styles.chart}>
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`Running Grand Prix points for ${rows.map(r => `${surname(r.d.name)} (${r.pts.at(-1) ?? 0})`).join(', ')}`}>
      {[0, Math.round(max / 2), max].map(v => <g key={v}><line x1={pad.l} x2={w - pad.r} y1={y(v)} y2={y(v)} stroke="currentColor" opacity=".15" /><text x="0" y={y(v) + 4}>{v}</text></g>)}
      {[...rows].reverse().map(r => <path key={r.d.code} d={r.pts.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join('')} fill="none" stroke={teamColor(r.d.team)} strokeWidth={r.d.code === s.champion.code ? 4 : 2.5} strokeDasharray={dashed.has(r.d.code) ? '7 5' : undefined} strokeLinejoin="round" />)}
      {ends.map(r => <text key={r.d.code} x={w - pad.r + 8} y={r.y + 4} fill={teamColor(r.d.team)} className={styles.chartLabel}>{surname(r.d.name)}</text>)}
      <text x={pad.l} y={h - 4}>R1</text><text x={w - pad.r} y={h - 4} textAnchor="end">R{rounds}</text>
    </svg>
  </figure>
}

function TeamBars({ teams }: { teams: SeasonStory['teams'] }) {
  const max = Math.max(...teams.map(t => t.points), 1)
  return <ol className={styles.teamBars} aria-label="Constructors’ championship">{teams.map(t => <li key={t.team}>
    <span>{t.position}. {t.team}</span><i style={{ width: `${Math.max(t.points / max * 100, 0.8)}%`, background: teamColor(t.team) }} /><b>{fmt(t.points)}</b>
  </li>)}</ol>
}

function Finale({ s, again }: { s: SeasonStory; again: () => void }) {
  const [url, setUrl] = useState<string | null>(null), [failed, setFailed] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    let live = true, made: string | null = null
    drawSeasonPoster(s).then(u => { made = u; if (live) setUrl(u) }).catch(() => { if (live) setFailed(true) })
    return () => { live = false; if (made) URL.revokeObjectURL(made) }
  }, [s])
  const file = `f1-wrapped-${s.season}.png`
  return <section className={`${fan.card} ${styles.finale}`} aria-labelledby="season-poster">
    <p className={fan.eyebrow}>THE CHEQUERED FLAG</p>
    <h2 id="season-poster" className={fan.title}>{s.season}, on one card.</h2>
    <p className={fan.lede}>{surname(s.champion.name)}, {s.teams[0]?.team}, {s.numbers.winners} winners and every race. Share it or save it.</p>
    <figure className={styles.poster}>
      {url ? <>
        <button type="button" className={styles.posterOpen} onClick={() => dialog.current?.showModal()} aria-label="Open the poster full size">
          {/* eslint-disable-next-line @next/next/no-img-element -- a local canvas export */}
          <img src={url} alt={`F1 Wrapped ${s.season} poster: ${s.champion.name} champion, ${s.teams[0]?.team} teams’ champion`} width={1080} height={1920} />
        </button>
        <dialog ref={dialog} className={fan.posterDialog} aria-label={`F1 Wrapped ${s.season} poster`}>
          <button type="button" className={fan.closePoster} onClick={() => dialog.current?.close()}>Close poster ×</button>
          {/* eslint-disable-next-line @next/next/no-img-element -- a local canvas export */}
          <img src={url} alt="" width={1080} height={1920} />
        </dialog>
      </> : <p role="status">{failed ? 'Couldn’t draw the poster. Please try again later.' : 'Drawing the poster…'}</p>}
    </figure>
    <div className={fan.endActions}>
      <button type="button" className={`${fan.primary} ${styles.light}`} disabled={!url} onClick={() => url && shareImage(url, file)}><Share2 size={16} /> Share image</button>
      <button type="button" className={fan.action} disabled={!url} onClick={() => url && savePoster(url, file)}><Download size={16} /> Save the poster</button>
    </div>
    <div className={styles.next}>
      <Link href="/wrapped/fans">Make your own Fan Wrapped <ArrowUpRight size={15} /></Link>
      <Link href={`/wrapped/${s.champion.slug}`}>{surname(s.champion.name)}’s Wrapped <ArrowUpRight size={15} /></Link>
      <Link href="/wrapped">Every driver’s Wrapped <ArrowUpRight size={15} /></Link>
    </div>
    <div className={fan.quietLinks}><button type="button" onClick={again}><ArrowLeft size={14} /> Watch the season again</button></div>
  </section>
}

/** One card as a 9:16 image in its own colours, for stories. */
async function shareCard(slide: HTMLElement | null, id: string, season: number) {
  if (!slide) return
  const style = getComputedStyle(slide)
  const h2 = slide.querySelector('h2'), small = h2?.querySelector('small')?.textContent?.trim() ?? ''
  const big = (h2?.textContent ?? '').replace(small, '').trim()
  const url = await drawSlideCard({ eyebrow: slide.querySelector('p')?.textContent ?? '', big, small, line: slide.querySelector('[data-share-line]')?.textContent ?? undefined,
    bg: style.backgroundColor === 'rgba(0, 0, 0, 0)' ? '#15151e' : style.backgroundColor, fg: style.color, brand: `F1 WRAPPED ${season}`, url: SEASON_URL })
  await shareImage(url, `f1-wrapped-${season}-${id}.png`)
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
