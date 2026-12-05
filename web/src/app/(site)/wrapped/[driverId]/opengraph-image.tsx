import { buildCards, teamColor, teaser, titleDecided } from '@/lib/wrapped'
import { getFanCalendar, getWrappedSeason } from '@/lib/wrapped-data'
import { ogSize, wrappedImage } from '../og'

export const alt = 'A driver’s 2026 season, told as a Wrapped story'
export const size = ogSize
export const contentType = 'image/png'

/** Team colour, the driver's code, their name and the hook the index teases. */
export default async function Image({ params }: { params: Promise<{ driverId: string }> }) {
  const { driverId } = await params
  const [data, calendar] = await Promise.all([getWrappedSeason().catch(() => null), getFanCalendar().catch(() => [])])
  const d = data?.drivers.find(x => x.slug === driverId)
  if (!data || !d) return wrappedImage({ bg: '#15151e', ink: '#f4f3ef', tag: 'THE DRIVER EDITION', children: <div style={{ display: 'flex', fontSize: 160 }}>WRAPPED 2026</div> })
  const names = Object.fromEntries(data.drivers.map(x => [x.code, x.name]))
  const champion = calendar.length ? titleDecided(data.season, calendar) : null
  const hook = teaser(buildCards(d, data.season, names, {}, { champion })).hook
  const champ = champion === d.code
  return wrappedImage({ bg: teamColor(d.team), ink: '#15151e', tag: champ ? '2026 WORLD CHAMPION' : `P${d.summary.position} · ${d.team.toUpperCase()}`, children:
    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 40 }}>
      <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 640 }}>
        <span style={{ fontSize: 76, lineHeight: 0.95 }}>{d.name.toUpperCase()}</span>
        <span style={{ display: 'flex', marginTop: 18, fontSize: 40, lineHeight: 1.05, fontFamily: 'sans-serif', fontWeight: 700, letterSpacing: -1 }}>{hook.length > 90 ? hook.slice(0, 88) + '…' : hook}</span>
      </div>
      <span style={{ fontSize: 290, lineHeight: 0.78, letterSpacing: -6 }}>{d.code}</span>
    </div> })
}
