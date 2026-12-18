import { timingSafeEqual } from 'node:crypto'

import type { NextRequest } from 'next/server'

/** O Vercel Cron manda `Authorization: Bearer <CRON_SECRET>`. */
export function isCronAuthorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET
  const header = request.headers.get('authorization')
  if (!secret || !header) return false

  const expected = Buffer.from(`Bearer ${secret}`)
  const received = Buffer.from(header)
  return expected.length === received.length && timingSafeEqual(expected, received)
}
