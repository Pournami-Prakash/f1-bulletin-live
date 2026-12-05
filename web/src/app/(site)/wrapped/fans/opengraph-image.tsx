import { ogSize, wrappedImage } from '../og'

export const alt = 'Fan Wrapped 2026: what kind of F1 fan are you?'
export const size = ogSize
export const contentType = 'image/png'

const TYPES = ['THE PROPHET', 'THE CHAOS ENJOYER', 'THE LOYALIST', 'THE NIGHT OWL', 'THE BIG HEART']

export default function Image() {
  return wrappedImage({ bg: '#e10600', ink: '#15151e', tag: 'FAN WRAPPED', children:
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
      <div style={{ display: 'flex', flexDirection: 'column', fontSize: 150, lineHeight: 0.86 }}>
        <span>WHAT KIND OF</span><span>F1 FAN</span><span style={{ color: '#f4f3ef' }}>ARE YOU?</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'flex-end' }}>
        {TYPES.map((t, i) => <span key={t} style={{ display: 'flex', fontSize: 34, padding: '8px 16px 2px', background: i % 2 ? '#15151e' : '#f4f3ef', color: i % 2 ? '#f4f3ef' : '#15151e', transform: `rotate(${i % 2 ? 2 : -2}deg)` }}>{t}</span>)}
      </div>
    </div> })
}
