import { ordinal, surname } from '@/lib/wrapped'
import { letter, type Answers, type FanTypeResult } from '@/lib/fan-wrapped'

type PosterInput = { answers: Answers; main: FanTypeResult; dash?: FanTypeResult; hours: number; names: (c: string) => string; race: (r: number) => string; color: string }

/** 4:5 PNG drawn on a canvas in the fan's P1 team colour (spec §5). No photos. */
export async function drawFanPoster({ answers: a, main, dash, hours, names, race, color }: PosterInput) {
  await document.fonts.ready
  const canvas = document.createElement('canvas'); canvas.width = 1080; canvas.height = 1350
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Poster rendering unavailable')
  const display = getComputedStyle(document.documentElement).getPropertyValue('--font-bebas').trim() || 'sans-serif'
  const ink = '#15151e'
  ctx.fillStyle = color === '#888888' ? '#f4f3ef' : color; ctx.fillRect(0, 0, 1080, 1350)
  ctx.fillStyle = '#ffffff40'; ctx.fillRect(0, 0, 1080, 1350); ctx.fillStyle = ink
  for (let x = 0; x < 18; x++) for (let y = 0; y < 2; y++) if ((x + y) % 2 === 0) ctx.fillRect(x * 60, y * 20, 60, 20)
  const text = (v: string, x: number, y: number, size: number, font = 'sans-serif', max = 970) => { ctx.font = `${size}px ${font}`; ctx.fillText(v, x, y, max) }
  text('F1 BULLETIN / FAN WRAPPED 2026', 54, 96, 22)
  text(main.title.toUpperCase(), 50, 250, 128, display)
  if (dash) text('WITH A DASH OF ' + dash.title.toUpperCase(), 54, 320, 44, display)
  text(main.line, 54, 380, 30)
  const rows: [string, string][] = []
  if (a.driverPodium?.length) rows.push(['MY DRIVER PODIUM', a.driverPodium.map((c, i) => `P${i + 1} ${surname(names(c))}`).join('   ')])
  if (a.racePodium?.length) rows.push(['MY RACE OF THE YEAR', race(a.racePodium[0])])
  if (hours) rows.push(['HOURS OF F1', `About ${hours}`])
  const harsh = Object.entries(a.grades ?? {}).sort((x, y) => x[1] - y[1])[0]
  if (harsh) rows.push(['HARSHEST GRADE', `${harsh[0]}: ${harsh[1]} (${letter(harsh[1])})`])
  if (a.relF1) rows.push(['RELATIONSHIP WITH F1', a.relF1])
  if (a.tip) rows.push(['PRE-SEASON PICK', `${surname(names(a.tip.driver))}, guessed ${ordinal(a.tip.guess)}`])
  rows.slice(0, 6).forEach(([label, value], i) => {
    const y = 500 + i * 128
    ctx.fillRect(54, y - 52, 972, 2)
    text(label, 54, y - 14, 20)
    text(value.toUpperCase(), 54, y + 46, 58, display)
  })
  text('What kind of F1 fan are you? f1bulletin.pournamiprakash.dev/wrapped/fans', 54, 1310, 22)
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Export failed')), 'image/png'))
  return URL.createObjectURL(blob)
}

/** Download a poster URL made by drawFanPoster. */
export function savePoster(url: string) {
  const link = document.createElement('a')
  link.href = url; link.download = 'fan-wrapped-2026.png'; link.click()
}
