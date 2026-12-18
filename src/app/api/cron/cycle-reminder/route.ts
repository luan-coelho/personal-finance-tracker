import { timingSafeEqual } from 'node:crypto'

import { type NextRequest, NextResponse } from 'next/server'

import { todayInBrazil } from '@/lib/cycle/cycle-api'
import { CYCLE_REMINDER_PAYLOAD, isPushConfigured, sendPush } from '@/lib/push/web-push-server'

import { PushSubscriptionService } from '@/services/push-subscription-service'

/** O Vercel Cron manda `Authorization: Bearer <CRON_SECRET>`. */
function isAuthorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET
  const header = request.headers.get('authorization')
  if (!secret || !header) return false

  const expected = Buffer.from(`Bearer ${secret}`)
  const received = Buffer.from(header)
  return expected.length === received.length && timingSafeEqual(expected, received)
}

/**
 * Lembrete da noite (21h em Brasília, ver `vercel.json`): avisa só os aparelhos de quem ainda não
 * tem a observação de hoje no gráfico. Remove inscrições que o serviço de push deu como expiradas.
 */
export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  }
  if (!isPushConfigured()) {
    return NextResponse.json({ error: 'Web Push não configurado' }, { status: 503 })
  }

  const targets = await PushSubscriptionService.listCycleReminderTargets(todayInBrazil())
  const results = await Promise.all(
    targets.map(async target => ({ id: target.id, result: await sendPush(target, CYCLE_REMINDER_PAYLOAD) })),
  )

  const expired = results.filter(item => item.result === 'expired').map(item => item.id)
  await PushSubscriptionService.deleteByIds(expired)

  return NextResponse.json({
    sent: results.filter(item => item.result === 'sent').length,
    expired: expired.length,
    failed: results.filter(item => item.result === 'failed').length,
  })
}
