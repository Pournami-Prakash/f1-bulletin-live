import type { Answers, FanTypeResult } from '@/lib/fan-wrapped'

type PosterInput = {
  answers: Answers; main: FanTypeResult; dash?: FanTypeResult; hours: number; color: string
  receipt: { id: string; title: string; items: string[] }[]
}

/** Full-resolution, content-sized season receipt. Every quiz choice is retained. */
export async function drawFanPoster({ answers, main, dash, hours, color, receipt }: PosterInput) {
  await document.fonts.ready
  const canvas = document.createElement('canvas'); canvas.width = 1600
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Poster rendering unavailable')
  const display = getComputedStyle(document.documentElement).getPropertyValue('--font-bebas').trim() || 'sans-serif'
  const ink = '#15151e', margin = 80, contentWidth = canvas.width - margin * 2
  const font = (size: number, face = 'sans-serif') => { ctx.font = `${size}px ${face}` }
  const wrap = (text: string, width: number, size: number, face = 'sans-serif') => {
    font(size, face)
    const lines: string[] = []; let line = ''
    for (const word of text.split(/\s+/)) {
      if (ctx.measureText(line ? `${line} ${word}` : word).width > width && line) { lines.push(line); line = '' }
      if (ctx.measureText(word).width > width) {
        for (const char of word) {
          if (ctx.measureText(line + char).width > width && line) { lines.push(line); line = '' }
          line += char
        }
      } else line += (line ? ' ' : '') + word
    }
    if (line) lines.push(line)
    return lines
  }
  // Keep the original bold, single-column receipt; grow it to retain every pick.
  const hasHours = answers.weekends !== undefined && answers.sessions
  let end = hasHours ? 540 : 470
  const blocks = receipt.map(row => {
    const y = end
    const heading = wrap(row.title.toUpperCase(), contentWidth, 30)
    const items = (row.items.length ? row.items : ['Not answered']).map(item => wrap(item, contentWidth, 56, display))
    const height = 30 + heading.length * 38 + 20 + items.reduce((n, lines) => n + lines.length * 65 + 12, 0) + 26
    end += height
    return { y, heading, items }
  })
  canvas.height = Math.max(1600, end + 130)
  ctx.fillStyle = color === '#888888' ? '#f4f3ef' : color
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#ffffff40'; ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = ink
  for (let x = 0; x < 20; x++) for (let y = 0; y < 2; y++) {
    if ((x + y) % 2 === 0) ctx.fillRect(x * 80, y * 20, 80, 20)
  }
  ctx.fillStyle = ink
  const text = (value: string, x: number, y: number, size: number, face = 'sans-serif') => { font(size, face); ctx.fillText(value, x, y) }
  text('F1 BULLETIN / FAN WRAPPED 2026', margin, 110, 26)
  let size = 126
  font(size, display)
  while (ctx.measureText(main.title.toUpperCase()).width > contentWidth && size > 40) { size -= 2; font(size, display) }
  text(main.title.toUpperCase(), margin - 3, 270, size, display)
  if (dash) text(`WITH A DASH OF ${dash.title.toUpperCase()}`, margin, 330, 38, display)
  for (const [i, line] of wrap(main.line, contentWidth, 38).entries()) text(line, margin, 395 + i * 46, 38)
  if (hasHours) text(`~${hours} HOURS OF F1`, margin, 470, 48, display)
  for (const block of blocks) {
    ctx.fillStyle = ink; ctx.fillRect(margin, block.y, contentWidth, 3)
    let y = block.y + 42
    for (const line of block.heading) { text(line, margin, y, 30); y += 38 }
    y += 14
    ctx.fillStyle = ink
    for (const lines of block.items) {
      for (const line of lines) { text(line, margin, y, 56, display); y += 65 }
      y += 12
    }
  }
  ctx.fillStyle = ink
  text('YOUR SEASON. YOUR PICKS.   f1bulletin.vercel.app/wrapped/fans', margin, canvas.height - 40, 24)
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Export failed')), 'image/png'))
  return URL.createObjectURL(blob)
}

/** Download a poster or share card URL made above. */
export function savePoster(url: string, file = 'fan-wrapped-2026.png') {
  const link = document.createElement('a')
  link.href = url; link.download = file; link.click()
}

type ShareInput = { main: FanTypeResult; dash?: FanTypeResult; color: string; tile: number; rows: { label: string; value: string }[]; format?: 'post' | 'story' }
const SPRITE = '/images/wrapped/fan-sculptures-v1.webp'
// Post is 4:5 (feeds on Instagram, X and Threads); story is 9:16 (Instagram and WhatsApp stories).
const LAYOUT = {
  post: { H: 1350, brand: 96, artY: 120, art: 400, title: 680, titleSize: 150, line: 748, dash: 800, grid: 870, cellH: 180, label: 58, value: 140, valueSize: 76, foot: 44 },
  story: { H: 1920, brand: 150, artY: 220, art: 540, title: 950, titleSize: 160, line: 1030, dash: 1090, grid: 1200, cellH: 250, label: 80, value: 190, valueSize: 96, foot: 90 },
}
const W = 1080, ink = '#15151e'
const displayFont = () => getComputedStyle(document.documentElement).getPropertyValue('--font-bebas').trim() || 'sans-serif'

function canvasFor(H: number) {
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

/** The fan-type card in post (1080×1350) or story (1080×1920) size: the object, the type, four favourites. */
export async function drawShareCard({ main, dash, color, tile, rows, format = 'post' }: ShareInput) {
  await document.fonts.ready
  const L = LAYOUT[format], margin = 72, full = W - margin * 2, display = displayFont()
  const { ctx, text, sprite, checker, png } = canvasFor(L.H)
  ctx.fillStyle = color === '#888888' ? '#f4f3ef' : color; ctx.fillRect(0, 0, W, L.H)
  ctx.fillStyle = '#ffffff33'; ctx.fillRect(0, 0, W, L.H)
  checker(ink)
  text('FAN WRAPPED 2026', margin, L.brand, 22, 'sans-serif', full, true)
  await sprite(tile, (W - L.art) / 2, L.artY, L.art)
  ctx.fillStyle = ink
  text(main.title.toUpperCase(), margin, L.title, L.titleSize, display, full, true)
  text(main.line, margin, L.line, 34, 'sans-serif', full, true)
  if (dash) text(`+ A DASH OF ${dash.title.toUpperCase()}`, margin, L.dash, 30, display, full, true)
  // Up to four favourites, never the same name twice. A lone or odd last favourite takes the full width.
  const seen = new Set<string>()
  const shown = rows.filter(r => !seen.has(r.value) && seen.add(r.value)).slice(0, 4)
  const half = full / 2
  if (shown.length) ctx.fillRect(margin, L.grid, full, 3)
  shown.forEach(({ label, value }, i) => {
    const wide = i === shown.length - 1 && i % 2 === 0
    const w = wide ? full : half, x = margin + (wide ? 0 : (i % 2) * half), y = L.grid + Math.floor(i / 2) * L.cellH
    if (i % 2) ctx.fillRect(x - 1, y + 24, 2, L.cellH - 48)
    if (i >= 2 && i % 2 === 0) ctx.fillRect(margin, y, full, 2)
    text(label.toUpperCase(), x + 24, y + L.label, 22, 'sans-serif', w - 48, wide)
    text(value.toUpperCase(), x + 24, y + L.value, L.valueSize, display, w - 48, wide)
  })
  text('f1bulletin.vercel.app/wrapped/fans', margin, L.H - L.foot, 22, 'sans-serif', full, true)
  return png()
}

export type SlideImage = { eyebrow: string; big: string; small?: string; line?: string; bg: string; fg: string; tile?: number }

/** Any story card as a 9:16 image: its label, its headline and its one line, in the card's own colours. */
export async function drawSlideCard({ eyebrow, big, small, line, bg, fg, tile }: SlideImage) {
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
  text('FAN WRAPPED 2026', margin, H - 100, 40, display, full)
  text('f1bulletin.vercel.app/wrapped/fans', margin, H - 56, 26, 'sans-serif', full)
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
