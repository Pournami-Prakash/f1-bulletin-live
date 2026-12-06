import type { Metadata } from 'next'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import { pageMetadata } from '@/lib/site-metadata'
import { getFanCalendar, getWrappedSeason, WRAPPED_PUBLIC } from '@/lib/wrapped-data'
import styles from './wrapped.module.css'
import DriverSelector from './DriverSelector'
import { buildCards, teaser, titleDecided } from '@/lib/wrapped'

// Rendered on request: the data is cached in getWrappedSeason, and the build has no database.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  ...pageMetadata('F1 Wrapped 2026: Drivers & Fan Quiz', 'Explore F1 Wrapped 2026: Formula 1 driver season recaps, race stats and comeback stories. Take the Fan Wrapped quiz and discover your F1 fan type.', '/wrapped', true),
  robots: { index: WRAPPED_PUBLIC, follow: true },
}

export default async function WrappedIndex() {
  const [data, calendar] = await Promise.all([getWrappedSeason(), getFanCalendar().catch(() => [])])
  const names=Object.fromEntries((data?.drivers??[]).map(d=>[d.code,d.name]))
  const champion = data && calendar.length ? titleDecided(data.season, calendar) : null
  return <>
    <Header />
    <main id="main-content" className={styles.landing}>
      {!data ? <div className={styles.empty}><h1>The season is getting its encore.</h1><p>We’re putting the stories together. Check back soon.</p></div> : <DriverSelector rounds={data.season.rounds.length} total={calendar.length} champion={champion} drivers={data.drivers.map(d => ({ code: d.code, slug: d.slug, name: d.name, number: d.number, team: d.team, story: d.story, ...teaser(buildCards(d,data.season,names,{},{ champion })) }))} />}
    </main>
    <Footer />
  </>
}
