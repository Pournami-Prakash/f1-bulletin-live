import { ImageResponse } from 'next/og'
import { googleFont, ogSize } from '../og'

export const alt = 'Fan Wrapped 2026: what kind of F1 fan are you?'
export const size = ogSize
export const contentType = 'image/png'

const RED = '#e10600'
const INK = '#15151e'
const PAPER = '#f4f3ef'
// The banner's chips, colours and tilt, with the names hidden: the fan type is the quiz's reveal.
// Widths roughly follow the real names so the cluster keeps its shape.
const TYPES = ['THE ???????', 'THE ????? ???????', 'THE ????????', 'THE ????? ???', 'THE ???????? ??????', 'THE ??? ?????']
const tilt = (i: number) => (i + 1) % 3 === 0 ? -1 : i % 2 ? 2 : -2

/** The Fan Wrapped banner from /wrapped, as the link preview. */
export default async function Image() {
  const [bebas, mono] = await Promise.all([googleFont('Bebas+Neue'), googleFont('JetBrains+Mono')])
  const display = bebas ? 'Bebas' : 'sans-serif'
  const body = mono ? 'Mono' : 'monospace'
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', overflow: 'hidden', background: RED, color: INK, padding: '50px 60px', fontFamily: body }}>
      <div style={{ position: 'absolute', right: -90, bottom: -170, width: 470, height: 470, borderRadius: 9999, border: `38px solid ${INK}1a`, display: 'flex' }} />
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', width: 640 }}>
        <span style={{ display: 'flex', fontSize: 18, letterSpacing: 3.5 }}>NEW · FAN WRAPPED · ABOUT THREE MINUTES</span>
        <div style={{ display: 'flex', flexDirection: 'column', fontFamily: display, fontSize: 104, lineHeight: 0.9, margin: '26px 0 22px' }}>
          <span>WHAT KIND OF</span><span>F1 FAN</span><span>ARE YOU?</span>
        </div>
        <div style={{ display: 'flex', fontSize: 18, lineHeight: 1.5, width: 600 }}>Build your podiums, crown the best radio message, pick the biggest surprise and grade the teams. Then meet your fan type.</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, alignSelf: 'flex-start', marginTop: 28, background: INK, color: PAPER, padding: '15px 22px', fontSize: 20 }}>
          <span>Lights out</span>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={PAPER} strokeWidth="2.4" strokeLinecap="square"><path d="M7 17 17 7M8 7h9v9" /></svg>
        </div>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', alignContent: 'center', gap: 12, flex: 1, paddingLeft: 10 }}>
        {TYPES.map((t, i) => <span key={t} style={{ display: 'flex', fontFamily: display, fontSize: 40, lineHeight: 1, padding: '13px 18px 9px', background: i % 2 ? INK : PAPER, color: i % 2 ? PAPER : INK, transform: `rotate(${tilt(i)}deg)` }}>{t}</span>)}
      </div>
    </div>,
    { ...ogSize, fonts: [
      ...(bebas ? [{ name: 'Bebas', data: bebas, style: 'normal' as const, weight: 400 as const }] : []),
      ...(mono ? [{ name: 'Mono', data: mono, style: 'normal' as const, weight: 400 as const }] : []),
    ] },
  )
}
