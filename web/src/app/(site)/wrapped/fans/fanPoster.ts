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

export function savePoster(url: string) {
  const link = document.createElement('a')
  link.href = url; link.download = 'fan-wrapped-2026.png'; link.click()
}
