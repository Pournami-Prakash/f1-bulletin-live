import { ogSize, wrappedImage } from '../og'

export const alt = 'The unofficial championships of 2026'
export const size = ogSize
export const contentType = 'image/png'

export default function Image() {
  return wrappedImage({ bg: '#c6b5f1', ink: '#191c19', tag: 'UNOFFICIAL TITLES', children:
    <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
      <div style={{ display: 'flex', flexDirection: 'column', fontSize: 124, lineHeight: 0.88 }}>
        <span>THE TITLES THE</span><span>STANDINGS DON’T SHOW.</span>
      </div>
      <div style={{ display: 'flex', gap: 14, fontSize: 38 }}>
        {['SUNDAY MERCHANT', 'FIRST-LAP MENACE', 'MODEL BREAKER'].map(t => <span key={t} style={{ display: 'flex', padding: '8px 16px 2px', background: '#191c19', color: '#c6b5f1' }}>{t}</span>)}
      </div>
    </div> })
}
