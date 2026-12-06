import test from 'node:test'
import assert from 'node:assert/strict'
import { load } from './load.mjs'

const { siteUrl, shareSiteUrl } = load('../src/lib/site-metadata.ts')
test('Google prefers the custom domain while sharing uses the neutral Vercel address', () => {
  assert.equal(siteUrl, 'https://f1bulletin.pournamiprakash.dev')
  assert.equal(shareSiteUrl, 'https://f1bulletin.vercel.app')
})
const makeSitemap = (publicPages, data) => load('../src/app/sitemap.ts', {
  '@/lib/site-metadata': { siteUrl },
  '@/lib/wrapped-data': { WRAPPED_PUBLIC: publicPages, getWrappedSeason: async () => { if (data instanceof Error) throw data; return data } },
}).default

test('the sitemap includes every published driver story alongside Wrapped and Fan Wrapped', async () => {
  const pages = await makeSitemap(true, { drivers: [{ slug: 'antonelli' }, { slug: 'ryo_hirakawa' }] })()
  const urls = pages.map(p => p.url)
  for (const path of ['/wrapped', '/wrapped/fans', '/wrapped/antonelli', '/wrapped/ryo_hirakawa']) {
    assert.ok(urls.includes(siteUrl + path), path)
  }
  assert.equal(new Set(urls).size, urls.length)
  assert.ok(urls.every(u => !u.includes('?preview')))
})

test('unpublished Wrapped pages stay out of the sitemap, and missing snapshots add no broken driver links', async () => {
  const hidden = await makeSitemap(false, { drivers: [{ slug: 'antonelli' }] })()
  assert.ok(hidden.every(p => !p.url.includes('/wrapped')))
  const missing = await makeSitemap(true, null)()
  assert.ok(missing.some(p => p.url.endsWith('/wrapped')))
  assert.ok(!missing.some(p => p.url.endsWith('/wrapped/antonelli')))
})

test('a temporary snapshot error preserves the static sitemap', async () => {
  const pages = await makeSitemap(true, new Error('Database unavailable'))()
  assert.ok(pages.some(p => p.url === siteUrl + '/wrapped'))
  assert.ok(pages.some(p => p.url === siteUrl))
})
