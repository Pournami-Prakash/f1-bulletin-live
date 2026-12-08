import type { FanTypeResult } from '@/lib/fan-wrapped'

/** Download a poster or share card URL made above. */
export function savePoster(url: string, file = 'fan-wrapped-2026.png') {
  const link = document.createElement('a')
  link.href = url; link.download = file; link.click()
}

type ShareInput = { main: FanTypeResult; dash?: FanTypeResult; color: string; tile: number; said: string[]; format?: 'post' | 'story' }
const SPRITE = '/images/wrapped/fan-sculptures-v1.webp'
// Post is 4:5 (feeds on Instagram, X and Threads); story is 9:16 (Instagram and WhatsApp stories, and the poster).
const LAYOUT = {
  post: { H: 1350, brand: 96, artY: 120, art: 400, title: 680, titleSize: 150, line: 748, dash: 800, rule: 860, said: 940, gap: 50, saidSize: 36, foot: 44 },
  story: { H: 1920, brand: 150, artY: 220, art: 540, title: 950, titleSize: 160, line: 1030, dash: 1090, rule: 1180, said: 1290, gap: 66, saidSize: 46, foot: 90 },
}
const W = 1080, ink = '#15151e'
export const displayFont = () => getComputedStyle(document.documentElement).getPropertyValue('--font-bebas').trim() || 'sans-serif'

export function canvasFor(H: number) {
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Poster rendering unavailable')
  // Text shrinks until it fits its box; `centre` places it in the middle of that box.
  const text = (value: string, x: number, y: number, size: number, face: string, max: number, centre = false) => {
    ctx.font = `${size}px ${face}`
    while (ctx.measureText(value).width > max && size > 14) { size -= 2; ctx.font = `${size}px ${face}` }
    ctx.fillText(value, centre ? x + (max - ctx.measureText(value).width) / 2 : x, y)
  }
  const wrap = (value: string, size: number, face: string, max: number) => {
    ctx.font = `${size}px ${face}`
    const lines: string[] = []; let line = ''
    for (const word of value.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word
      if (ctx.measureText(next).width > max && line) { lines.push(line); line = word } else line = next
    }
    if (line) lines.push(line)
    return lines
  }
  const sprite = async (tile: number, x: number, y: number, size: number) => {
    try {
      const img = new Image(); img.src = SPRITE; await img.decode()
      const cell = img.naturalWidth / 4
      ctx.drawImage(img, (tile % 4) * cell, Math.floor(tile / 4) * cell, cell, cell, x, y, size, size)
    } catch { /* the card still reads without its artwork */ }
  }
  const checker = (colour: string) => { ctx.fillStyle = colour; for (let x = 0; x < 27; x++) for (let y = 0; y < 2; y++) if ((x + y) % 2 === 0) ctx.fillRect(x * 40, y * 20, 40, 20) }
  const png = () => new Promise<string>((resolve, reject) => canvas.toBlob(b => b ? resolve(URL.createObjectURL(b)) : reject(new Error('Export failed')), 'image/png'))
  return { ctx, text, wrap, sprite, checker, png }
}

/** The poster, in post (1080×1350) or story (1080×1920) size: the object, the type, and a short read on the fan's season. */
export async function drawShareCard({ main, dash, color, tile, said, format = 'post' }: ShareInput) {
  await document.fonts.ready
  const L = LAYOUT[format], margin = 72, full = W - margin * 2, display = displayFont()
  const { ctx, text, wrap, sprite, checker, png } = canvasFor(L.H)
  ctx.fillStyle = color === '#888888' ? '#f4f3ef' : color; ctx.fillRect(0, 0, W, L.H)
  ctx.fillStyle = '#ffffff33'; ctx.fillRect(0, 0, W, L.H)
  checker(ink)
  text('FAN WRAPPED 2026', margin, L.brand, 22, 'sans-serif', full, true)
  await sprite(tile, (W - L.art) / 2, L.artY, L.art)
  ctx.fillStyle = ink
  text(main.title.toUpperCase(), margin, L.title, L.titleSize, display, full, true)
  text(main.line, margin, L.line, 34, 'sans-serif', full, true)
  if (dash) text(`+ A DASH OF ${dash.title.toUpperCase()}`, margin, L.dash, 30, display, full, true)
  // The read, as one paragraph. A sentence that would run into the footer is dropped, not squeezed.
  const room = Math.floor((L.H - L.foot - 80 - L.said) / L.gap) + 1
  let shown = said.slice(0, 3), lines = wrap(shown.join(' '), L.saidSize, 'sans-serif', full - 40)
  while (lines.length > room && shown.length > 1) { shown = shown.slice(0, -1); lines = wrap(shown.join(' '), L.saidSize, 'sans-serif', full - 40) }
  if (lines.length) ctx.fillRect(W / 2 - 60, L.rule, 120, 4)
  lines.slice(0, room).forEach((l, i) => text(l, margin, L.said + i * L.gap, L.saidSize, 'sans-serif', full, true))
  text('f1bulletin.vercel.app/wrapped/fans', margin, L.H - L.foot, 22, 'sans-serif', full, true)
  return png()
}

export type SlideImage = { eyebrow: string; big: string; small?: string; line?: string; bg: string; fg: string; tile?: number; brand?: string; url?: string }

/** Any story card as a 9:16 image: its label, its headline and its one line, in the card's own colours. */
export async function drawSlideCard({ eyebrow, big, small, line, bg, fg, tile, brand = 'FAN WRAPPED 2026', url = 'f1bulletin.vercel.app/wrapped/fans' }: SlideImage) {
  await document.fonts.ready
  const H = 1920, margin = 84, full = W - margin * 2, display = displayFont()
  const { ctx, text, wrap, sprite, checker, png } = canvasFor(H)
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H)
  checker(fg)
  // The label as a pill, like on the card.
  ctx.font = '30px sans-serif'
  const label = eyebrow.toUpperCase(), pill = Math.min(full, ctx.measureText(label).width + 56)
  ctx.fillStyle = fg; ctx.beginPath(); ctx.roundRect(margin, 150, pill, 64, 32); ctx.fill()
  ctx.fillStyle = bg; text(label, margin + 28, 193, 30, 'sans-serif', pill - 56)
  // The headline: as big as it can be in three lines or fewer.
  let size = 260, lines = wrap(big.toUpperCase(), size, display, full)
  while ((lines.length > 3 || lines.some(l => { ctx.font = `${size}px ${display}`; return ctx.measureText(l).width > full })) && size > 60) { size -= 10; lines = wrap(big.toUpperCase(), size, display, full) }
  const said = line ? wrap(line, 46, 'sans-serif', full).slice(0, 6) : []
  // Centre the whole block between the label and the footer, so short cards don't leave a hole.
  const block = (tile !== undefined ? 620 : 0) + lines.length * size * 0.92 + (small ? 100 : 0) + (said.length ? 110 + (said.length - 1) * 62 : 0)
  let y = 290 + Math.max(0, (H - 230 - 290 - block) / 2)
  if (tile !== undefined) { await sprite(tile, (W - 560) / 2, y, 560); y += 620 }
  ctx.fillStyle = fg
  for (const l of lines) { y += size * 0.92; text(l, margin, y, size, display, full) }
  if (small) { y += 100; text(small.toUpperCase(), margin, y, 90, display, full) }
  if (said.length) { y += 110; for (const l of said) { text(l, margin, y, 46, 'sans-serif', full); y += 62 } }
  ctx.fillRect(margin, H - 170, full, 3)
  text(brand, margin, H - 100, 40, display, full)
  text(url, margin, H - 56, 26, 'sans-serif', full)
  return png()
}

/** On phones, hand the image to the share sheet (Instagram, WhatsApp…); elsewhere, download it. */
export async function shareImage(url: string, file: string) {
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare) {
    try {
      const blob = await (await fetch(url)).blob()
      const image = new File([blob], file, { type: 'image/png' })
      if (navigator.canShare({ files: [image] })) { await navigator.share({ files: [image] }); return }
    } catch (e) { if ((e as Error).name === 'AbortError') return }
  }
  savePoster(url, file)
}
