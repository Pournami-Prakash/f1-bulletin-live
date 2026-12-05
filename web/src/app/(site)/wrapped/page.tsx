import type { Metadata } from 'next'
import Link from 'next/link'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import { pageMetadata } from '@/lib/site-metadata'
import { teamColor } from '@/lib/wrapped'
import { getWrappedSeason, WRAPPED_PUBLIC } from '@/lib/wrapped-data'
import styles from './wrapped.module.css'

// Rendered on request: the data is cached in getWrappedSeason, and the build has no database.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  ...pageMetadata('F1 Wrapped 2026', '22 drivers. 22 very different seasons. Pick a driver and see what their 2026 felt like, card by card.', '/wrapped'),
  robots: { index: WRAPPED_PUBLIC, follow: true },
}

export default async function WrappedIndex() {
  const data = await getWrappedSeason()
  return <>
    <Header />
    <main id="main-content" className={styles.page}>
      <p className={styles.eyebrow}>F1 Bulletin Wrapped · 2026</p>
      <h1 className={styles.title}>22 drivers. 22 very different seasons.</h1>
      <p className={styles.lede}>The standings tell you where they finished. Wrapped tells you what their season felt like.</p>
      {!data ? <p className={styles.note}>Wrapped is being computed. Check back soon.</p> : <>
        <ol className={styles.grid}>
          {data.drivers.map(d => (
            <li key={d.code}>
              <Link href={`/wrapped/${d.slug}`} className={styles.driver} style={{ '--team': teamColor(d.team) } as React.CSSProperties}>
                <span className={styles.pos}>{d.summary.position}</span>
                <span className={styles.driverName}>{d.name}</span>
                <span className={styles.driverTeam}>{d.teams.join(' / ')}{d.story === 'super_sub' ? ' · super-sub' : ''}</span>
              </Link>
            </li>
          ))}
        </ol>
        <Link href="/wrapped/championships" className={styles.cta}>The unofficial championships →</Link>
      </>}
    </main>
    <Footer />
  </>
}
