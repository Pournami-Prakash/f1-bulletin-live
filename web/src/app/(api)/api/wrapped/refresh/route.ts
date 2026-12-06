import { revalidateTag } from 'next/cache'
import { ok, unauthorized, validateIngestAuth } from '@/lib/api'

export const dynamic = 'force-dynamic'

/**
 * POST /api/wrapped/refresh — called by build_wrapped.py right after it writes a season.
 * Auth: Authorization: Bearer <INGEST_KEY>. Expires the cached Wrapped data at once,
 * so the next visit reads the new season instead of waiting for the hourly expiry.
 */
export async function POST(req: Request) {
  if (!validateIngestAuth(req)) return unauthorized()
  revalidateTag('wrapped', { expire: 0 })
  return ok({ refreshed: 'wrapped' })
}
