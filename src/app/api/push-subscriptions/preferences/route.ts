import { type NextRequest, NextResponse } from 'next/server'

import { pushPreferencesSchema } from '@/app/db/schemas/push-subscription-schema'

import { getCurrentSession } from '@/lib/auth'
import { cycleErrorResponse } from '@/lib/cycle/cycle-api'

import { PushSubscriptionService } from '@/services/push-subscription-service'

/**
 * Preferências de notificação deste aparelho. Lê as atuais e, se `plannerDigest` vier no corpo,
 * muda antes. O endpoint vai no corpo, nunca na URL.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getCurrentSession()
    if (!session) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
    }

    const { endpoint, ...values } = pushPreferencesSchema.parse(await request.json())
    const preferences = await PushSubscriptionService.updatePreferences(session.user.id, endpoint, values)
    if (!preferences) {
      return NextResponse.json({ error: 'Notificações não ativadas neste aparelho' }, { status: 404 })
    }
    return NextResponse.json(preferences)
  } catch (error) {
    return cycleErrorResponse(error, 'Erro ao salvar as preferências de notificação')
  }
}
