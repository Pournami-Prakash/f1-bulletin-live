import type { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/site-metadata'
import { getWrappedSeason, WRAPPED_PUBLIC } from '@/lib/wrapped-data'

// Driver stories come from the published snapshot, which is cached separately.
export const dynamic = 'force-dynamic'

const routes = [
  '',
  '/analytics',
  '/circuit',
  '/championship',
  '/drivers',
  '/guide',
  '/intelligence',
  '/predictions',
  '/standings',
  '/stats',
  '/stories',
  '/wrapped',
  '/wrapped/fans',
  '/wrapped/season',
  '/wrapped/championships',
]

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = routes.filter(path => WRAPPED_PUBLIC || !path.startsWith('/wrapped')).map((path, index) => ({
    url: `${siteUrl}${path}`,
    changeFrequency: path === '/guide' ? 'monthly' : 'daily',
    priority: index === 0 ? 1 : 0.8,
  }))
  if (!WRAPPED_PUBLIC) return pages
  // Keep the site's static URLs discoverable during a temporary data outage.
  const data = await getWrappedSeason().catch(() => null)
  return [...pages, ...(data?.drivers ?? []).map(driver => ({
    url: `${siteUrl}/wrapped/${driver.slug}`,
    changeFrequency: 'weekly' as const,
    priority: 0.7,
  }))]
}
