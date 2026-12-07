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
  const ink = '#15151e', paper = '#f4f3ef', margin = 64, gap = 56, colWidth = (1600 - margin * 2 - gap) / 2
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
  // Balance complete sections across two columns rather than dropping picks to fit a fixed canvas.
  const ends = [390, 390]
  const blocks = receipt.map((row, i) => {
    const column = ends[0] <= ends[1] ? 0 : 1, y = ends[column]
    const heading = wrap(`${String(i + 1).padStart(2, '0')} / ${row.title.toUpperCase()}`, colWidth, 30, display)
    const items = (row.items.length ? row.items : ['Not answered']).map(item => wrap(item, colWidth, 38))
    const height = 30 + heading.length * 36 + 18 + items.reduce((n, lines) => n + lines.length * 49 + 16, 0) + 22
    ends[column] += height + 26
    return { x: margin + column * (colWidth + gap), y, heading, items, empty: !row.items.length }
  })
  canvas.height = Math.max(1100, ...ends) + 90
  ctx.fillStyle = paper; ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = color; ctx.fillRect(0, 0, canvas.width, 324)
  ctx.fillStyle = ink
  const text = (value: string, x: number, y: number, size: number, face = 'sans-serif') => { font(size, face); ctx.fillText(value, x, y) }
  text('F1 BULLETIN / FAN WRAPPED 2026', margin, 62, 26)
  let size = 126
  font(size, display)
  while (ctx.measureText(main.title.toUpperCase()).width > 1472 && size > 40) { size -= 2; font(size, display) }
  text(main.title.toUpperCase(), margin - 3, 190, size, display)
  if (dash) text(`WITH A DASH OF ${dash.title.toUpperCase()}`, margin, 242, 38, display)
  const stats = [
    ...(answers.weekends !== undefined ? [`${answers.weekends} WEEKENDS`] : []),
    ...(answers.weekends !== undefined && answers.sessions ? [`~${hours} HOURS OF F1`] : []),
    'YOUR COMPLETE SEASON PICKS',
  ]
  text(stats.join('   /   '), margin, 290, 24)
  for (const block of blocks) {
    ctx.fillStyle = ink; ctx.fillRect(block.x, block.y, colWidth, 3)
    let y = block.y + 42
    for (const line of block.heading) { text(line, block.x, y, 30, display); y += 36 }
    y += 14
    ctx.fillStyle = block.empty ? '#75727b' : ink
    for (const lines of block.items) {
      for (const line of lines) { text(line, block.x, y, 38); y += 49 }
      y += 16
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
