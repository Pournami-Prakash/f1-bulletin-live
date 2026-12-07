import type { Metadata } from 'next'
import { pageMetadata } from '@/lib/site-metadata'
import { WRAPPED_PUBLIC } from '@/lib/wrapped-data'
import { getFanProps } from '@/lib/fan-props'
import FanWrapped from './FanWrapped'
import styles from './fan.module.css'

// Rendered on request: the data is cached, and the build has no database.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  ...pageMetadata('F1 Wrapped 2026 Fan Quiz', 'Make your F1 Fan Wrapped 2026. Build your Formula 1 podiums, pick your favourite moments, grade the teams and discover your fan type.', '/wrapped/fans', true),
  robots: { index: WRAPPED_PUBLIC, follow: true },
}

export default async function FanWrappedPage() {
  const props = await getFanProps()
  if (!props) return <main id="main-content" className={styles.shell}><div className={styles.closed}><h1>Fan Wrapped is warming up.</h1><p>Your season, according to you, opens soon.</p></div></main>
  return <FanWrapped {...props} />
}
