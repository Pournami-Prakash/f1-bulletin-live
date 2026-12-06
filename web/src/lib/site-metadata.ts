import type { Metadata } from 'next'

export const siteUrl = 'https://f1bulletin.pournamiprakash.dev'
// A neutral address for Reddit and sharing; canonicals continue to use siteUrl.
export const shareSiteUrl = 'https://f1bulletin.vercel.app'
export const siteName = 'F1 Bulletin'
export const siteDescription =
  'Live Formula 1 news, race analytics, standings, circuit insights, strategy data, and probabilistic race predictions in one dashboard.'

export function pageMetadata(
  title: string,
  description: string,
  path: string,
  /** true when the route has its own opengraph-image: the page then leaves images unset so that file is used. */
  ownImage = false,
): Metadata {
  const meta: Metadata = {
    title: { absolute: `${title} | ${siteName}` },
    description,
    alternates: { canonical: path },
    openGraph: {
      type: 'website',
      url: path,
      siteName,
      title: `${title} | ${siteName}`,
      description,
      images: [
        {
          url: '/social-card',
          width: 1200,
          height: 630,
          alt: `${siteName} — live Formula 1 intelligence`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} | ${siteName}`,
      description,
      images: ['/social-card'],
    },
  }
  if (ownImage) { delete meta.openGraph!.images; delete meta.twitter!.images }
  return meta
}
