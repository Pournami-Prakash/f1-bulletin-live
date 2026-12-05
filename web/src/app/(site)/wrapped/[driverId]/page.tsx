import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import { pageMetadata } from '@/lib/site-metadata'
import { buildCards, teamColor } from '@/lib/wrapped'
import { getEditorial, getWrappedSeason, WRAPPED_PUBLIC } from '@/lib/wrapped-data'
import WrappedStory from '../WrappedStory'
import styles from '../wrapped.module.css'

// Rendered on request: the data is cached in getWrappedSeason, and the build has no database.
export const dynamic = 'force-dynamic'

type Params = { params: Promise<{ driverId: string }>; searchParams: Promise<{ preview?: string }> }

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { driverId } = await params
  const data = await getWrappedSeason()
  const d = data?.drivers.find(x => x.slug === driverId)
  if (!d) return {}
  return {
    ...pageMetadata(`${d.name}: Wrapped 2026`, `${d.name}'s 2026 season, card by card: the stat nobody noticed, the rival, and the race our model got wrong.`, `/wrapped/${d.slug}`),
    robots: { index: WRAPPED_PUBLIC, follow: true },
  }
}

export default async function DriverWrappedPage({ params, searchParams }: Params) {
  const [{ driverId }, { preview }] = await Promise.all([params, searchParams])
  const data = await getWrappedSeason()
  const d = data?.drivers.find(x => x.slug === driverId)
  if (!data || !d) notFound()
  const names = Object.fromEntries(data.drivers.map(x => [x.code, x.name]))
  const editorial = getEditorial(d.code, preview === '1')
  const cards = buildCards(d, data.season, names, editorial)
  const color = teamColor(d.team)
  return <>
    <Header />
    <main id="main-content" className={styles.page}>
      <p className={styles.eyebrow}>F1 Bulletin Wrapped · 2026{editorial.status === 'draft' ? ' · draft editorial' : ''}</p>
      <h1 className={styles.title} style={{ color }}>{d.name}</h1>
      <WrappedStory name={d.name} code={d.code} team={d.teams.join(' / ')} color={color} cards={cards}
        shape={d.shape} model={d.model.series}
        circuits={Object.fromEntries(data.season.rounds.map(r => [r.round, r.circuit]))}
        highRound={d.weekends.high?.round ?? null} />
      <p className={styles.note}>Computed from {data.season.rounds.length} Grands Prix · results checked against the Jolpica F1 API · updated {new Date(data.season.checks.computed_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</p>
    </main>
    <Footer />
  </>
}
