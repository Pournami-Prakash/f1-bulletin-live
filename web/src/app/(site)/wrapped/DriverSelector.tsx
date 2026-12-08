'use client'

import { useId, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { ArrowDown, ArrowUpRight, Search, Play } from 'lucide-react'
import { teamColor } from '@/lib/wrapped'
import styles from './wrapped.module.css'

type Driver = { code: string; slug: string; name: string; team: string; number: string | null; story: string; hook: string; big: string }

const subscribe = () => () => {}

export default function DriverSelector({ drivers, rounds, total = 0, champion = null }: { drivers: Driver[]; rounds: number; total?: number; champion?: string | null }) {
  const ready = useSyncExternalStore(subscribe, () => true, () => false)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const searchId = useId()
  const visible = drivers.filter(d => `${d.name} ${d.code} ${d.team}`.toLowerCase().includes(search.toLowerCase())
    && (filter === 'all' || d.story === filter))
  const leader = drivers[0]
  return <>
    <section className={styles.intro} aria-labelledby="wrapped-title">
      <div className={styles.introCopy}>
        <p className={styles.eyebrow}>F1 Wrapped 2026 · The season, replayed.</p>
        <h1 id="wrapped-title">THE GRID.<br /><span>HAD STORIES.</span></h1>
        <p className={styles.introDek}>Your Formula 1 season in review. Explore driver stats, comebacks and signature moves, or take the Fan Wrapped quiz to discover your fan type.</p>
        <a className={styles.primary} href="#drivers">Find your driver <ArrowDown size={17} /></a>
        <p className={styles.coverage}>{drivers.filter(d=>d.story==='full').length} full seasons · {drivers.filter(d=>d.story==='super_sub').length} guest stories · {total > rounds ? `${rounds} of ${total} GPs · the finale lands after the race` : `${rounds} GPs`}</p>
      </div>
      {leader&&<Link className={styles.indexFeature} href={`/wrapped/${leader.slug}`} style={{'--team':teamColor(leader.team)} as React.CSSProperties}>
        <div><span>{leader.code === champion ? '2026 WORLD CHAMPION' : '2026 / THE DRIVER EDITION'}</span><span>{leader.code}</span></div>
        <p>{leader.name}</p><strong>{leader.big}</strong><h2>{leader.hook}</h2>
        <span className={styles.indexFeatureEnd}>Start their story <ArrowUpRight size={20}/></span>
      </Link>}
    </section>
    <div className={styles.ticker} aria-hidden="true"><span>THE NUMBERS</span>↗<span>THE NOISE</span>↗<span>THE WHAT-IFS</span>↗<span>THE RECEIPTS</span>↗<span>YOUR DRIVER</span></div>
    <Link href="/wrapped/season" className={styles.champTeaser} style={{ background: '#27F4D2', marginTop: 0, marginBottom: 28 }}><div><p className={styles.eyebrow}>New · The whole season · about two minutes</p><h2>2026, in one story.</h2><p>The champion, the title race, the teams, every race winner and the records, on one poster you can share.</p></div><ArrowUpRight size={40} /></Link>
    <Link href="/wrapped/fans" className={styles.fanBanner}>
      <div className={styles.fanBannerCopy}>
        <p className={styles.eyebrow}>New · Fan Wrapped · about three minutes</p>
        <h2>What kind of F1 fan<br />are you?</h2>
        <p>Build your podiums, crown the best radio message, pick the biggest surprise and grade the teams. Then meet your fan type.</p>
        <span className={styles.fanBannerCta}>Lights out <ArrowUpRight size={18} /></span>
      </div>
      <ul className={styles.fanTypes} aria-hidden="true">{['The Prophet', 'The Chaos Enjoyer', 'The Loyalist', 'The Night Owl', 'The Underdog Backer', 'The Big Heart'].map(t => <li key={t}>{t}</li>)}</ul>
    </Link>
    <section id="drivers" className={styles.roster} aria-labelledby="drivers-title">
      <div className={styles.rosterHead}><div><p className={styles.eyebrow}>Pick a side. Press play.</p><h2 id="drivers-title">Your main character?</h2></div>
        {leader && <Link className={styles.featured} href={`/wrapped/${leader.slug}`}><Play size={14} fill="currentColor" /> Start with: {leader.name.split(' ').at(-1)} <ArrowUpRight size={15} /></Link>}
      </div>
      <div className={styles.rosterTools}>
        <div className={styles.filters} role="group" aria-label="Driver stories">
          {[['all', 'The whole grid'], ['full', 'Full seasons'], ['super_sub', 'Super-subs']].map(([value, label]) => <button type="button" disabled={!ready} key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}
        </div>
        <label className={styles.search} htmlFor={searchId}><Search size={16} /><span className={styles.srOnly}>Find a driver or team</span><input id={searchId} type="search" disabled={!ready} placeholder="Driver or team…" value={search} onChange={e => setSearch(e.target.value)} /></label>
      </div>
      <p className={styles.srOnly} role="status">{visible.length} driver stories</p>
      <ul className={styles.driverShelf}>
        {visible.map((d) => <li key={d.code}>
          <Link href={`/wrapped/${d.slug}`} className={styles.driverAlbum} style={{ '--team': teamColor(d.team) } as React.CSSProperties}>
            <span className={styles.driverAlbumTop}><span>{d.code === champion ? '2026 WORLD CHAMPION' : d.story === 'super_sub' ? 'GUEST APPEARANCE' : '2026 / DRIVER EDITION'}</span><ArrowUpRight size={18} /></span>
            <span className={styles.driverCode} aria-hidden="true">{d.code}</span>
            <span className={styles.driverHook}>{d.hook}</span>
            <span className={styles.driverAlbumFoot}><strong>{d.name}</strong><span>{d.team}</span></span>
          </Link>
        </li>)}
      </ul>
      {!visible.length && <p className={styles.noResults}>No driver in that lane. <button type="button" onClick={() => { setSearch(''); setFilter('all') }}>Reset the grid</button></p>}
    </section>
    <Link href="/wrapped/championships" className={styles.champTeaser}><div><p className={styles.eyebrow}>An argument waiting to happen</p><h2>The titles the standings don’t show.</h2><p>Sunday Merchant. First-Lap Menace. Model Breaker. Meet the unofficial champions.</p></div><ArrowUpRight size={40} /></Link>
  </>
}
