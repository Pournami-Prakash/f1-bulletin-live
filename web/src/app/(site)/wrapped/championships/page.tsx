import type { Metadata } from 'next'
import Link from 'next/link'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import { pageMetadata } from '@/lib/site-metadata'
import { teamColor } from '@/lib/wrapped'
import { getWrappedSeason, WRAPPED_PUBLIC } from '@/lib/wrapped-data'
import styles from '../wrapped.module.css'

// Rendered on request: the data is cached in getWrappedSeason, and the build has no database.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  ...pageMetadata('The Unofficial 2026 Championships', 'Who won the Sunday Merchant title? Not who you think. Five championships the points table never shows.', '/wrapped/championships', true),
  robots: { index: WRAPPED_PUBLIC, follow: true },
}

const ORDER = ['sunday_merchant', 'first_lap_menace', 'damage_limitation', 'chaos_magnet', 'model_breaker']

export default async function Championships() {
  const data = await getWrappedSeason()
  if (!data) return null
  const byCode = Object.fromEntries(data.drivers.map(d => [d.code, d]))
  return <>
    <Header />
    <main id="main-content" className={styles.page}>
      <p className={styles.eyebrow}>F1 Bulletin Wrapped · 2026</p>
      <h1 className={styles.title}>The unofficial championships</h1>
      <p className={styles.lede}>The points table has one winner. These have five.</p>
      <div className={styles.champs}>
        {ORDER.map(key => data.season.championships[key]).filter(Boolean).map(c => (
          <section key={c.title} className={styles.champ}>
            <p className={styles.claim} data-claim={c.label}>{c.label}</p>
            <h2>{c.title}</h2>
            <ol>
              {c.table.slice(0, 10).map(row => {
                const d = byCode[row.driver]
                return <li key={row.driver} style={{ '--team': teamColor(d?.team ?? '') } as React.CSSProperties}>
                  <span className={styles.pos}>{row.rank}</span>
                  <Link href={`/wrapped/${d?.slug ?? row.driver.toLowerCase()}`}>{d?.name ?? row.driver}</Link>
                  <span className={styles.value}>{row.value > 0 && c.unit.includes('above') ? '+' : ''}{row.value.toLocaleString('en-GB', { maximumFractionDigits: 2 })}</span>
                </li>
              })}
            </ol>
            <details><summary>How it's scored</summary><p>{c.formula}. Unit: {c.unit}.</p></details>
          </section>
        ))}
      </div>
      <Link href="/wrapped" className={styles.cta}>Pick a driver →</Link>
    </main>
    <Footer />
  </>
}
