import { sendNotification, WebPushError } from 'web-push'

import type { PushSubscription } from '@/app/db/schemas/push-subscription-schema'

/** Conteúdo da notificação. Lido pelo listener `push` em `src/app/sw.ts`. */
export interface PushPayload {
  title: string
  body: string
  /** Abre esta rota ao tocar na notificação. */
  url: string
  /** Notificações com a mesma tag se substituem em vez de empilhar. */
  tag?: string
}

export type PushSendResult = 'sent' | 'expired' | 'failed'

function getVapidDetails() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  const privateKey = process.env.VAPID_PRIVATE_KEY
  const subject = process.env.VAPID_SUBJECT
  if (!publicKey || !privateKey || !subject) return null
  return { publicKey, privateKey, subject }
}

export function isPushConfigured() {
  return getVapidDetails() !== null
}

/**
 * Envia um push para um aparelho. `expired` quando o serviço de push diz que a inscrição não existe
 * mais (404/410): quem chama deve apagá-la.
 */
export async function sendPush(subscription: PushSubscription, payload: PushPayload): Promise<PushSendResult> {
  const vapidDetails = getVapidDetails()
  if (!vapidDetails) throw new Error('Web Push não configurado: defina as chaves VAPID')

  try {
    await sendNotification(
      { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
      JSON.stringify(payload),
      // 12 horas: um lembrete da noite não serve no dia seguinte.
      { vapidDetails, TTL: 60 * 60 * 12, urgency: 'normal', timeout: 10_000 },
    )
    return 'sent'
  } catch (error) {
    if (error instanceof WebPushError && (error.statusCode === 404 || error.statusCode === 410)) {
      return 'expired'
    }
    return 'failed'
  }
}

/** Texto neutro: aparece na tela bloqueada, então não fala de fertilidade nem do ciclo. */
export const CYCLE_REMINDER_PAYLOAD: PushPayload = {
  title: 'Hora da anotação de hoje',
  body: 'Toque para registrar.',
  url: '/admin/cycle?new=1',
  tag: 'cycle-reminder',
}

/** Resumo da manhã do Planner. Sem títulos de tarefa: a notificação aparece na tela bloqueada. */
export function plannerDigestPayload(counts: { today: number; overdue: number }): PushPayload {
  const parts: string[] = []
  if (counts.today > 0) parts.push(counts.today === 1 ? '1 para hoje' : `${counts.today} para hoje`)
  if (counts.overdue > 0) parts.push(counts.overdue === 1 ? '1 atrasada' : `${counts.overdue} atrasadas`)

  return {
    title: 'Seu dia no Planner',
    body: `${parts.join(' · ')}. Toque para ver.`,
    url: '/admin/planner',
    tag: 'planner-digest',
  }
}
