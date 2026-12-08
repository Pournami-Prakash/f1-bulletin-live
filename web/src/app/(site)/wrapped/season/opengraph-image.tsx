import { ogSize, wrappedImage } from '../og'

export const alt = 'F1 Wrapped 2026: the whole season in one story'
export const size = ogSize
export const contentType = 'image/png'

export default function Image() {
  return wrappedImage({ bg: '#27F4D2', ink: '#15151e', tag: 'THE SEASON', children:
    <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
      <div style={{ display: 'flex', flexDirection: 'column', fontSize: 132, lineHeight: 0.88 }}>
        <span>THE 2026 SEASON,</span><span>IN ONE STORY.</span>
      </div>
      <div style={{ display: 'flex', gap: 14, fontSize: 38 }}>
        {['THE CHAMPION', 'THE TITLE RACE', 'EVERY WINNER'].map(t => <span key={t} style={{ display: 'flex', padding: '8px 16px 2px', background: '#15151e', color: '#27F4D2' }}>{t}</span>)}
      </div>
    </div> })
}
