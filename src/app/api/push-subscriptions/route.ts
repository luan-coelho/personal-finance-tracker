import { type NextRequest, NextResponse } from 'next/server'

import { pushEndpointSchema, savePushSubscriptionSchema } from '@/app/db/schemas/push-subscription-schema'

import { getCurrentSession } from '@/lib/auth'
import { cycleErrorResponse } from '@/lib/cycle/cycle-api'

import { PushSubscriptionService } from '@/services/push-subscription-service'

/** Liga o lembrete neste aparelho: grava a inscrição de Web Push de quem está logado. */
export async function POST(request: NextRequest) {
  try {
    const session = await getCurrentSession()
    if (!session) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
    }

    const data = savePushSubscriptionSchema.parse(await request.json())
    const userAgent = request.headers.get('user-agent')?.slice(0, 512) ?? null
    await PushSubscriptionService.save(session.user.id, data, userAgent)

    return NextResponse.json({ success: true }, { status: 201 })
  } catch (error) {
    return cycleErrorResponse(error, 'Erro ao ativar o lembrete')
  }
}

/** Desliga o lembrete neste aparelho. O endpoint vai no corpo, nunca na URL. */
export async function DELETE(request: NextRequest) {
  try {
    const session = await getCurrentSession()
    if (!session) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
    }

    const { endpoint } = pushEndpointSchema.parse(await request.json())
    await PushSubscriptionService.deleteForUser(session.user.id, endpoint)

    return NextResponse.json({ success: true })
  } catch (error) {
    return cycleErrorResponse(error, 'Erro ao desativar o lembrete')
  }
}
