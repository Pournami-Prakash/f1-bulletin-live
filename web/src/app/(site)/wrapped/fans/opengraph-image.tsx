import { ImageResponse } from 'next/og'
import { googleFont, ogSize } from '../og'

export const alt = 'Fan Wrapped 2026: what kind of F1 fan are you?'
export const size = ogSize
export const contentType = 'image/png'

const RED = '#e10600'
const INK = '#15151e'
const PAPER = '#f4f3ef'
/** The Fan Wrapped banner from /wrapped as the link preview, with a fan-type card whose name stays hidden: that is the quiz's reveal. */
export default async function Image() {
  const [bebas, mono] = await Promise.all([googleFont('Bebas+Neue'), googleFont('JetBrains+Mono')])
  const display = bebas ? 'Bebas' : 'sans-serif'
  const body = mono ? 'Mono' : 'monospace'
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', overflow: 'hidden', background: RED, color: INK, padding: '50px 60px', fontFamily: body }}>
      <div style={{ position: 'absolute', right: -90, bottom: -170, width: 470, height: 470, borderRadius: 9999, border: `38px solid ${INK}1a`, display: 'flex' }} />
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', width: 640 }}>
        <span style={{ display: 'flex', fontSize: 18, letterSpacing: 3.5 }}>SIX FAN TYPES · ONE OF THEM IS YOU</span>
        <div style={{ display: 'flex', flexDirection: 'column', fontFamily: display, fontSize: 104, lineHeight: 0.9, margin: '26px 0 22px' }}>
          <span>WHAT KIND OF</span><span>F1 FAN</span><span>ARE YOU?</span>
        </div>
        <div style={{ display: 'flex', fontSize: 18, lineHeight: 1.5, width: 600 }}>Build your podiums, crown the best radio message, pick the biggest surprise and grade the teams. Then meet your fan type.</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, alignSelf: 'flex-start', marginTop: 28, background: INK, color: PAPER, padding: '15px 22px', fontSize: 20 }}>
          <span>Lights out</span>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={PAPER} strokeWidth="2.4" strokeLinecap="square"><path d="M7 17 17 7M8 7h9v9" /></svg>
        </div>
      </div>
      <div style={{ display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'flex-end' }}>
        <div style={{ display: 'flex', flexDirection: 'column', width: 380, padding: '30px 30px 26px', background: PAPER, color: INK, transform: 'rotate(-3deg)', boxShadow: `14px 14px 0 ${INK}` }}>
          <span style={{ display: 'flex', fontSize: 16, letterSpacing: 3 }}>F1 WRAPPED 2026</span>
          <span style={{ display: 'flex', fontFamily: display, fontSize: 64, lineHeight: 0.9, marginTop: 18 }}>YOUR FAN TYPE</span>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, marginTop: 20 }}>
            <span style={{ display: 'flex', fontFamily: display, fontSize: 64, lineHeight: 0.9 }}>THE</span>
            <div style={{ display: 'flex', flex: 1, height: 52, background: INK }} />
          </div>
          <div style={{ display: 'flex', height: 3, background: INK, marginTop: 26 }} />
          <span style={{ display: 'flex', fontSize: 16, letterSpacing: 2, marginTop: 14 }}>REVEALED AT THE FINISH</span>
        </div>
      </div>
    </div>,
    { ...ogSize, fonts: [
      ...(bebas ? [{ name: 'Bebas', data: bebas, style: 'normal' as const, weight: 400 as const }] : []),
      ...(mono ? [{ name: 'Mono', data: mono, style: 'normal' as const, weight: 400 as const }] : []),
    ] },
  )
}
