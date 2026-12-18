import { and, eq, inArray } from 'drizzle-orm'

import { db } from '@/app/db'
import { cycleChartsTable } from '@/app/db/schemas/cycle-chart-schema'
import { cycleObservationsTable } from '@/app/db/schemas/cycle-observation-schema'
import {
  type PushSubscription,
  pushSubscriptionsTable,
  type SavePushSubscriptionValues,
} from '@/app/db/schemas/push-subscription-schema'

export class PushSubscriptionService {
  /** Grava a inscrição do aparelho. O mesmo endpoint passa para quem estiver logado agora. */
  static async save(userId: string, data: SavePushSubscriptionValues, userAgent: string | null) {
    const values = {
      userId,
      endpoint: data.endpoint,
      p256dh: data.keys.p256dh,
      auth: data.keys.auth,
      userAgent,
      cycleReminder: true,
    }

    const [subscription] = await db
      .insert(pushSubscriptionsTable)
      .values(values)
      .onConflictDoUpdate({
        target: pushSubscriptionsTable.endpoint,
        set: { ...values, updatedAt: new Date() },
      })
      .returning()

    return subscription
  }

  static async findForUser(userId: string, endpoint: string): Promise<PushSubscription | null> {
    const [subscription] = await db
      .select()
      .from(pushSubscriptionsTable)
      .where(and(eq(pushSubscriptionsTable.userId, userId), eq(pushSubscriptionsTable.endpoint, endpoint)))
      .limit(1)

    return subscription ?? null
  }

  static async deleteForUser(userId: string, endpoint: string) {
    await db
      .delete(pushSubscriptionsTable)
      .where(and(eq(pushSubscriptionsTable.userId, userId), eq(pushSubscriptionsTable.endpoint, endpoint)))
  }

  /** Liga ou desliga o resumo do Planner neste aparelho; devolve as preferências atuais. */
  static async updatePreferences(userId: string, endpoint: string, values: { plannerDigest?: boolean }) {
    const condition = and(eq(pushSubscriptionsTable.userId, userId), eq(pushSubscriptionsTable.endpoint, endpoint))
    if (values.plannerDigest !== undefined) {
      await db
        .update(pushSubscriptionsTable)
        .set({ plannerDigest: values.plannerDigest, updatedAt: new Date() })
        .where(condition)
    }
    const [subscription] = await db
      .select({ plannerDigest: pushSubscriptionsTable.plannerDigest })
      .from(pushSubscriptionsTable)
      .where(condition)
      .limit(1)
    return subscription ?? null
  }

  /**
   * Aparelhos que recebem o resumo da manhã do Planner: inscrições com o resumo ligado de quem tem
   * tarefa aberta para hoje ou atrasada, com as contagens de cada pessoa.
   */
  static async listPlannerDigestTargets(
    counts: Map<string, { today: number; overdue: number }>,
  ): Promise<Array<PushSubscription & { today: number; overdue: number }>> {
    const userIds = [...counts.keys()]
    if (userIds.length === 0) return []

    const subscriptions = await db
      .select()
      .from(pushSubscriptionsTable)
      .where(and(eq(pushSubscriptionsTable.plannerDigest, true), inArray(pushSubscriptionsTable.userId, userIds)))

    return subscriptions.map(subscription => ({
      ...subscription,
      ...(counts.get(subscription.userId) ?? { today: 0, overdue: 0 }),
    }))
  }

  /** Remove inscrições que o serviço de push diz não existirem mais (404/410). */
  static async deleteByIds(ids: string[]) {
    if (ids.length === 0) return
    await db.delete(pushSubscriptionsTable).where(inArray(pushSubscriptionsTable.id, ids))
  }

  /**
   * Aparelhos que devem receber o lembrete da noite: inscrições com o lembrete ligado de quem
   * participa de um gráfico (dona ou cônjuge) que ainda não tem a observação de `date`.
   */
  static async listCycleReminderTargets(date: string): Promise<PushSubscription[]> {
    const charts = await db
      .select({ id: cycleChartsTable.id, ownerId: cycleChartsTable.ownerId, partnerId: cycleChartsTable.partnerId })
      .from(cycleChartsTable)

    if (charts.length === 0) return []

    const recorded = await db
      .select({ chartId: cycleObservationsTable.chartId })
      .from(cycleObservationsTable)
      .where(eq(cycleObservationsTable.date, date))
    const recordedCharts = new Set(recorded.map(row => row.chartId))

    const userIds = charts
      .filter(chart => !recordedCharts.has(chart.id))
      .flatMap(chart => (chart.partnerId ? [chart.ownerId, chart.partnerId] : [chart.ownerId]))

    if (userIds.length === 0) return []

    return db
      .select()
      .from(pushSubscriptionsTable)
      .where(and(eq(pushSubscriptionsTable.cycleReminder, true), inArray(pushSubscriptionsTable.userId, userIds)))
  }
}
