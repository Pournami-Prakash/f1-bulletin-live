import type { Metadata } from 'next'
import { pageMetadata } from '@/lib/site-metadata'
import { getWrappedPasses, getWrappedSeason, WRAPPED_PUBLIC, WRAPPED_SEASON } from '@/lib/wrapped-data'
import { approvedOnly } from '@/lib/fan-wrapped'
import { buildSeasonStory } from '@/lib/season-wrapped'
import shortlists from '@/data/wrapped/fan-shortlists-2026.json'
import SeasonWrapped from './SeasonWrapped'
import fan from '../fans/fan.module.css'

// Rendered on request: the data is cached in getWrappedSeason, and the build has no database.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  ...pageMetadata('F1 Wrapped 2026: The Season', 'The 2026 Formula 1 season in one story: the champion, the title race, the teams, every race winner, the records and the moments, on one shareable poster.', '/wrapped/season', true),
  robots: { index: WRAPPED_PUBLIC, follow: true },
}

export default async function SeasonWrappedPage() {
  const [data, passes] = await Promise.all([getWrappedSeason(), getWrappedPasses(WRAPPED_SEASON).catch(() => ({}))])
  const story = data && buildSeasonStory(data.season, data.drivers, approvedOnly(shortlists), passes)
  if (!story) return <main id="main-content" className={fan.shell}><div className={fan.closed}><h1>The season story is on its way.</h1><p>Check back once the last race is in.</p></div></main>
  return <SeasonWrapped s={story} />
}
