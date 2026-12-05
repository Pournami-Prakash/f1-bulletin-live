import { ogSize, wrappedImage } from './og'

export const alt = 'F1 Wrapped 2026: the grid had stories'
export const size = ogSize
export const contentType = 'image/png'

export default function Image() {
  return wrappedImage({ bg: '#15151e', ink: '#f4f3ef', tag: 'THE DRIVER EDITION', children:
    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
      <div style={{ display: 'flex', flexDirection: 'column', fontSize: 168, lineHeight: 0.86 }}>
        <span>THE GRID.</span><span style={{ color: '#ed302b' }}>HAD STORIES.</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'flex-end', fontSize: 40 }}>
        {['ANT', 'VER', 'NOR', 'LEC'].map((c, i) => <span key={c} style={{ display: 'flex', padding: '8px 18px 2px', background: ['#27F4D2', '#3671C6', '#FF8000', '#E8002D'][i], color: '#15151e' }}>{c}</span>)}
      </div>
    </div> })
}
