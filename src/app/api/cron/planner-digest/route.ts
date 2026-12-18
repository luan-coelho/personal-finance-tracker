import { type NextRequest, NextResponse } from 'next/server'

import { isCronAuthorized } from '@/lib/cron-auth'
import { todayIso } from '@/lib/planner/iso-date'
import { isPushConfigured, plannerDigestPayload, sendPush } from '@/lib/push/web-push-server'

import { PlannerTaskService } from '@/services/planner-task-service'
import { PushSubscriptionService } from '@/services/push-subscription-service'

/**
 * Resumo da manhã do Planner (8h em Brasília, ver `vercel.json`): avisa quem tem tarefas abertas
 * criadas por si para hoje ou atrasadas. Remove inscrições que o serviço de push deu como expiradas.
 */
export async function GET(request: NextRequest) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  }
  if (!isPushConfigured()) {
    return NextResponse.json({ error: 'Web Push não configurado' }, { status: 503 })
  }

  const counts = await PlannerTaskService.digestCountsByUser(todayIso())
  const targets = await PushSubscriptionService.listPlannerDigestTargets(counts)
  const results = await Promise.all(
    targets.map(async target => ({ id: target.id, result: await sendPush(target, plannerDigestPayload(target)) })),
  )

  const expired = results.filter(item => item.result === 'expired').map(item => item.id)
  await PushSubscriptionService.deleteByIds(expired)

  return NextResponse.json({
    sent: results.filter(item => item.result === 'sent').length,
    expired: expired.length,
    failed: results.filter(item => item.result === 'failed').length,
  })
}
