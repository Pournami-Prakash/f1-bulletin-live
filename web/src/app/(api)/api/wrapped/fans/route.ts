import { NextResponse } from 'next/server'
import { unstable_cache } from 'next/cache'
import { getNeonSql } from '@/lib/neon'
import { consumeWriteBudget } from '@/lib/rate-limit'
import { logEvent } from '@/lib/observability'
import { aggregate, approvedOnly, cleanAnswers, fanTypes, shocksFor, type Answers, type KnownAnswers } from '@/lib/fan-wrapped'
import { getFanProps } from '@/lib/fan-props'
import { getWrappedSeason, WRAPPED_SEASON } from '@/lib/wrapped-data'
import shortlists from '@/data/wrapped/fan-shortlists-2026.json'

export const dynamic = 'force-dynamic'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const noStore = { 'Cache-Control': 'no-store' }
// Postgres "undefined_table": the answers table is not migrated yet, so results are simply not open.
const missingTable = (e: unknown) => (e as { code?: string })?.code === '42P01'

const readResults = unstable_cache(async (season: number) => {
  const [rows, props] = await Promise.all([
    getNeonSql('read')`SELECT answers FROM fan_wrapped_answers WHERE season = ${season}`,
    getFanProps().catch(() => null),
  ])
  // Each set's fan type is worked out here, the same way the page does, so only the counts leave the server.
  return aggregate(rows.map(r => r.answers as Answers), props ? a => fanTypes(a, props)[0]?.key : undefined)
}, ['fan-wrapped-results-v4-types'], { revalidate: 300, tags: ['fan-wrapped'] })

/** Fan results: counts per question. Raw answer sets never leave the server. */
export async function GET() {
  try {
    return NextResponse.json({ ok: true, available: true, data: await readResults(WRAPPED_SEASON) }, { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } })
  } catch (e) {
    if (!missingTable(e)) logEvent('error', 'fan_wrapped_results_failed', {})
    return NextResponse.json({ ok: true, available: false }, { headers: noStore })
  }
}

async function body(request: Request) {
  if (Number(request.headers.get('content-length') ?? 0) > 8192) return null
  try { return await request.json() as Record<string, unknown> } catch { return null }
}

/** What a ballot may name this season: real drivers, teams, raced rounds and live shortlist items. */
async function knownAnswers(): Promise<KnownAnswers | undefined> {
  const data = await getWrappedSeason().catch(() => null)
  const fan = data?.season.fan
  if (!data || !fan) return undefined
  const lists = approvedOnly(shortlists)
  return {
    drivers: new Set(data.drivers.map(d => d.code)),
    teams: new Set(fan.team_standings.map(t => t.team)),
    rounds: new Set(Object.keys(fan.races).map(Number)),
    moments: new Set(lists.moments.map(m => m.id)),
    // The hand-picked list, plus the model's shocks so answers given before the list changed stay valid.
    shocks: new Set([...lists.shocks.map(s => s.id), ...data.drivers.flatMap(d => shocksFor(d).map(s => s.id))]),
    letdowns: new Set(lists.letdowns.map(l => l.id)),
    photos: new Set(lists.photos.map(l => l.id)),
    radio: new Set(lists.radio.map(r => r.id)),
    life: new Set(lists.life.map(l => l.id)),
  }
}

/** Save or update one anonymous answer set, keyed by the id kept in the player's browser. */
export async function POST(request: Request) {
  const input = await body(request)
  const id = typeof input?.id === 'string' ? input.id : ''
  const answers = cleanAnswers(input?.answers, await knownAnswers())
  if (!UUID.test(id) || !answers) return NextResponse.json({ ok: false, error: 'Invalid answers' }, { status: 400, headers: noStore })
  try {
    if (!await consumeWriteBudget(request, 'fan-wrapped', 120)) return NextResponse.json({ ok: false, error: 'Too many saves today' }, { status: 429, headers: noStore })
    await getNeonSql('write')`INSERT INTO fan_wrapped_answers (id, season, answers) VALUES (${id}, ${WRAPPED_SEASON}, ${JSON.stringify(answers)}::jsonb)
      ON CONFLICT (id) DO UPDATE SET answers = EXCLUDED.answers, updated_at = now()`
    return NextResponse.json({ ok: true, saved: true }, { headers: noStore })
  } catch (e) {
    if (missingTable(e)) return NextResponse.json({ ok: true, saved: false }, { headers: noStore })
    logEvent('error', 'fan_wrapped_save_failed', {})
    return NextResponse.json({ ok: false, error: 'Could not save right now' }, { status: 503, headers: noStore })
  }
}

/** "Delete my answers". */
export async function DELETE(request: Request) {
  const input = await body(request)
  const id = typeof input?.id === 'string' ? input.id : ''
  if (!UUID.test(id)) return NextResponse.json({ ok: false, error: 'Invalid id' }, { status: 400, headers: noStore })
  try {
    await getNeonSql('write')`DELETE FROM fan_wrapped_answers WHERE id = ${id}`
  } catch (e) {
    if (!missingTable(e)) return NextResponse.json({ ok: false, error: 'Could not delete right now' }, { status: 503, headers: noStore })
  }
  return NextResponse.json({ ok: true, deleted: true }, { headers: noStore })
}
