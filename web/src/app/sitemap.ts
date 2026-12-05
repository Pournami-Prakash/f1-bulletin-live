import type { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/site-metadata'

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
  '/wrapped/championships',
]

export default function sitemap(): MetadataRoute.Sitemap {
  return routes.map((path, index) => ({
    url: `${siteUrl}${path}`,
    changeFrequency: path === '/guide' ? 'monthly' : 'daily',
    priority: index === 0 ? 1 : 0.8,
  }))
}
