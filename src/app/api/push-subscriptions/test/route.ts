import { type NextRequest, NextResponse } from 'next/server'

import { pushEndpointSchema } from '@/app/db/schemas/push-subscription-schema'

import { getCurrentSession } from '@/lib/auth'
import { cycleErrorResponse } from '@/lib/cycle/cycle-api'
import { CYCLE_REMINDER_PAYLOAD, isPushConfigured, sendPush } from '@/lib/push/web-push-server'

import { PushSubscriptionService } from '@/services/push-subscription-service'

/** Envia agora o lembrete para este aparelho, para conferir se chega. */
export async function POST(request: NextRequest) {
  try {
    const session = await getCurrentSession()
    if (!session) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
    }
    if (!isPushConfigured()) {
      return NextResponse.json({ error: 'O envio de notificações não está configurado no servidor' }, { status: 503 })
    }

    const { endpoint } = pushEndpointSchema.parse(await request.json())
    const subscription = await PushSubscriptionService.findForUser(session.user.id, endpoint)
    if (!subscription) {
      return NextResponse.json({ error: 'Lembrete não está ativo neste aparelho' }, { status: 404 })
    }

    const result = await sendPush(subscription, CYCLE_REMINDER_PAYLOAD)
    if (result === 'expired') {
      await PushSubscriptionService.deleteByIds([subscription.id])
      return NextResponse.json(
        { error: 'A inscrição deste aparelho expirou. Ative o lembrete de novo.' },
        { status: 410 },
      )
    }
    if (result === 'failed') {
      return NextResponse.json({ error: 'Não foi possível enviar a notificação' }, { status: 502 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    return cycleErrorResponse(error, 'Erro ao enviar a notificação de teste')
  }
}
