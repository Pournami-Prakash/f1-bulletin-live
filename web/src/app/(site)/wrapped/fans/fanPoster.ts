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

type ShareInput = { main: FanTypeResult; dash?: FanTypeResult; color: string; tile: number; rows: { label: string; value: string }[] }
const SPRITE = '/images/wrapped/fan-sculptures-v1.webp'

/** 4:5 share card (1080×1350, the feed size for Instagram, X and Threads): the object, the type, four favourites. */
export async function drawShareCard({ main, dash, color, tile, rows }: ShareInput) {
  await document.fonts.ready
  const W = 1080, H = 1350, margin = 72, ink = '#15151e'
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Poster rendering unavailable')
  const display = getComputedStyle(document.documentElement).getPropertyValue('--font-bebas').trim() || 'sans-serif'
  ctx.fillStyle = color === '#888888' ? '#f4f3ef' : color; ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = '#ffffff33'; ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = ink
  for (let x = 0; x < 27; x++) for (let y = 0; y < 2; y++) if ((x + y) % 2 === 0) ctx.fillRect(x * 40, y * 20, 40, 20)
  // Text shrinks until it fits its box; `centre` places it in the middle of that box.
  const text = (value: string, x: number, y: number, size: number, face: string, max: number, centre = false) => {
    ctx.font = `${size}px ${face}`
    while (ctx.measureText(value).width > max && size > 14) { size -= 2; ctx.font = `${size}px ${face}` }
    ctx.fillText(value, centre ? x + (max - ctx.measureText(value).width) / 2 : x, y)
  }
  const full = W - margin * 2
  text('FAN WRAPPED 2026', margin, 96, 22, 'sans-serif', full, true)
  // The type's object is the hero; the card still reads without it.
  const art = 400
  try {
    const img = new Image(); img.src = SPRITE; await img.decode()
    const cell = img.naturalWidth / 4
    ctx.drawImage(img, (tile % 4) * cell, Math.floor(tile / 4) * cell, cell, cell, (W - art) / 2, 120, art, art)
  } catch { /* no artwork */ }
  ctx.fillStyle = ink
  text(main.title.toUpperCase(), margin, 680, 150, display, full, true)
  text(main.line, margin, 748, 34, 'sans-serif', full, true)
  if (dash) text(`+ A DASH OF ${dash.title.toUpperCase()}`, margin, 800, 30, display, full, true)
  // Up to four favourites, never the same name twice. A lone or odd last favourite takes the full width.
  const seen = new Set<string>()
  const shown = rows.filter(r => !seen.has(r.value) && seen.add(r.value)).slice(0, 4)
  const top = 870, half = full / 2, cellH = 180
  if (shown.length) ctx.fillRect(margin, top, full, 3)
  shown.forEach(({ label, value }, i) => {
    const wide = i === shown.length - 1 && i % 2 === 0
    const w = wide ? full : half, x = margin + (wide ? 0 : (i % 2) * half), y = top + Math.floor(i / 2) * cellH
    if (i % 2) ctx.fillRect(x - 1, y + 24, 2, cellH - 48)
    if (i >= 2 && i % 2 === 0) ctx.fillRect(margin, y, full, 2)
    text(label.toUpperCase(), x + 24, y + 58, 22, 'sans-serif', w - 48, wide)
    text(value.toUpperCase(), x + 24, y + 140, 76, display, w - 48, wide)
  })
  text('f1bulletin.vercel.app/wrapped/fans', margin, H - 44, 22, 'sans-serif', full, true)
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Export failed')), 'image/png'))
  return URL.createObjectURL(blob)
}
