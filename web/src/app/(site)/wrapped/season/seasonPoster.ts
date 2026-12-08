import { surname, teamColor } from '@/lib/wrapped'
import type { SeasonStory } from '@/lib/season-wrapped'
import { canvasFor, displayFont } from '../fans/fanPoster'

const W = 1080, H = 1920, ink = '#15151e', margin = 72, full = W - margin * 2
export const SEASON_URL = 'f1bulletin.vercel.app/wrapped/season'

/** Readable text on a team colour: dark on light colours, light on dark ones. */
export function inkOn(hex: string) {
  const n = parseInt(hex.replace('#', ''), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255
  return (r * 299 + g * 587 + b * 114) / 1000 > 140 ? ink : '#f4f3ef'
}

/** The whole season on one 9:16 card: the champion, the top three, the teams' champion, every race winner and the headline numbers. */
export async function drawSeasonPoster(s: SeasonStory) {
  await document.fonts.ready
  const display = displayFont(), colour = teamColor(s.champion.team), fg = inkOn(colour)
  const { ctx, text, checker, png } = canvasFor(H)
  ctx.fillStyle = colour; ctx.fillRect(0, 0, W, H)
  checker(fg)
  ctx.fillStyle = fg
  text(`F1 WRAPPED ${s.season}`, margin, 120, 28, 'sans-serif', full, true)

  // The champion.
  ctx.font = '30px sans-serif'
  const label = 'WORLD CHAMPION', pill = ctx.measureText(label).width + 56
  ctx.beginPath(); ctx.roundRect((W - pill) / 2, 180, pill, 60, 30); ctx.fill()
  ctx.fillStyle = colour; text(label, (W - pill) / 2 + 28, 221, 30, 'sans-serif', pill - 56)
  ctx.fillStyle = fg
  text(surname(s.champion.name).toUpperCase(), margin, 470, 260, display, full, true)
  const c = s.champion
  text(`${c.points} points · ${c.wins} wins · ${c.podiums} podiums · ${c.poles} poles`, margin, 540, 36, 'sans-serif', full, true)

  // The top three and the teams' champion, side by side.
  ctx.fillRect(margin, 600, full, 3)
  text('DRIVERS', margin, 660, 30, 'sans-serif', 420)
  s.podium.forEach((d, i) => {
    const y = 740 + i * 80
    text(`${i + 1}`, margin, y, 64, display, 50)
    text(surname(d.name).toUpperCase(), margin + 56, y, 64, display, 300)
    text(`${d.points}`, margin + 360, y, 40, display, 100)
  })
  const team = s.teams[0], right = margin + 520
  ctx.fillRect(right - 40, 630, 3, 270)
  if (team) {
    text('CONSTRUCTORS', right, 660, 30, 'sans-serif', full - 520)
    text(team.team.toUpperCase(), right, 760, 92, display, full - 520)
    text(`${team.points} points`, right, 820, 36, 'sans-serif', full - 520)
    const next = s.teams[1]
    if (next) text(`${team.points - next.points} clear of ${next.team}`, right, 870, 28, 'sans-serif', full - 520)
  }

  // Every race winner, one block per round in the winner's team colour.
  ctx.fillRect(margin, 940, full, 3)
  text(`${s.numbers.races} RACES, ${s.numbers.winners} WINNERS`, margin, 1000, 30, 'sans-serif', full)
  const gap = 6, cols = Math.min(12, s.races.length), cell = (full - gap * (cols - 1)) / cols, rowH = 92
  s.races.forEach((r, i) => {
    const x = margin + (i % cols) * (cell + gap), y = 1030 + Math.floor(i / cols) * (rowH + gap)
    const bg = r.winner ? teamColor(r.winner.team) : '#888888'
    ctx.fillStyle = bg; ctx.fillRect(x, y, cell, rowH)
    ctx.strokeStyle = fg; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, cell - 2, rowH - 2)
    ctx.fillStyle = inkOn(bg)
    text(`R${r.round}`, x + 8, y + 26, 20, 'sans-serif', cell - 16)
    text(r.winner?.code ?? '—', x + 8, y + 76, 40, display, cell - 16)
  })
  ctx.fillStyle = fg

  // The headline numbers.
  const n = s.numbers, top = 1270
  ctx.fillRect(margin, top, full, 3)
  const stats: [string, string][] = [
    [n.laps.toLocaleString('en-GB'), 'laps raced'], [n.poleSitters.toString(), 'pole-sitters'], [n.leadChanges.toString(), 'lead changes'],
    [n.safetyCarLaps.toString(), 'safety-car laps'], [n.km.toLocaleString('en-GB'), 'km raced'], n.passes !== null ? [n.passes.toLocaleString('en-GB'), 'on-track passes'] : [`${c.margin}`, 'point title margin'],
  ]
  const col = full / 3
  stats.forEach(([v, l], i) => {
    const x = margin + (i % 3) * col, y = top + 140 + Math.floor(i / 3) * 210
    text(v, x, y, 130, display, col - 20)
    text(l.toUpperCase(), x, y + 46, 24, 'sans-serif', col - 20)
  })

  ctx.fillRect(margin, H - 170, full, 3)
  text(`F1 WRAPPED ${s.season}`, margin, H - 100, 40, display, full)
  text(SEASON_URL, margin, H - 56, 26, 'sans-serif', full)
  return png()
}
