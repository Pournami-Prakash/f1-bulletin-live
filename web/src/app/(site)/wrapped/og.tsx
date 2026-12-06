import { ImageResponse } from 'next/og'
import type { ReactNode } from 'react'

export const ogSize = { width: 1200, height: 630 }

/** A Google font for share images, fetched as TTF; null (default font) if Google Fonts is unreachable. */
export async function googleFont(family: string): Promise<ArrayBuffer | null> {
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family}`)).text()
    const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1]
    return url ? await (await fetch(url)).arrayBuffer() : null
  } catch { return null }
}
const bebas = () => googleFont('Bebas+Neue')

/** The shared Wrapped share-card frame: wordmark top left, a tag top right, the page's own art below. */
export async function wrappedImage({ bg, ink, tag, children }: { bg: string; ink: string; tag: string; children: ReactNode }) {
  const font = await bebas()
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '56px 64px', background: bg, color: ink, fontFamily: font ? 'Bebas' : 'sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 30, letterSpacing: 3 }}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}><span>F1 BULLETIN</span><span style={{ opacity: 0.55 }}>/ WRAPPED 2026</span></div>
        <span style={{ display: 'flex', border: `3px solid ${ink}`, padding: '6px 14px 2px' }}>{tag}</span>
      </div>
      {children}
    </div>,
    { ...ogSize, fonts: font ? [{ name: 'Bebas', data: font, style: 'normal', weight: 400 }] : undefined },
  )
}
