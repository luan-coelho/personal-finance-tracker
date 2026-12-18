import { and, asc, eq, gte, lte } from 'drizzle-orm'

import { db } from '@/app/db'
import {
  type CycleObservation,
  cycleObservationsTable,
  type UpsertCycleObservationValues,
} from '@/app/db/schemas/cycle-observation-schema'

export interface CycleObservationRange {
  from?: string
  to?: string
}

export class CycleObservationService {
  static async listByChart(chartId: string, range: CycleObservationRange = {}): Promise<CycleObservation[]> {
    const conditions = [eq(cycleObservationsTable.chartId, chartId)]
    if (range.from) conditions.push(gte(cycleObservationsTable.date, range.from))
    if (range.to) conditions.push(lte(cycleObservationsTable.date, range.to))

    return db
      .select()
      .from(cycleObservationsTable)
      .where(and(...conditions))
      .orderBy(asc(cycleObservationsTable.date))
  }

  static async findByDate(chartId: string, date: string): Promise<CycleObservation | null> {
    const [observation] = await db
      .select()
      .from(cycleObservationsTable)
      .where(and(eq(cycleObservationsTable.chartId, chartId), eq(cycleObservationsTable.date, date)))
      .limit(1)

    return observation || null
  }

  /** Cria ou substitui a observação do dia (uma por data em cada gráfico). */
  static async upsert(chartId: string, userId: string, data: UpsertCycleObservationValues): Promise<CycleObservation> {
    const values = {
      bleeding: data.bleeding,
      sensation: data.sensation,
      appearance: data.appearance,
      description: data.description ?? null,
      isChange: data.isChange,
      intercourse: data.intercourse,
      factors: data.factors,
      notes: data.notes ?? null,
    }

    const [observation] = await db
      .insert(cycleObservationsTable)
      .values({ ...values, chartId, date: data.date, createdBy: userId, updatedBy: userId, createdAt: new Date() })
      .onConflictDoUpdate({
        target: [cycleObservationsTable.chartId, cycleObservationsTable.date],
        set: { ...values, updatedBy: userId, updatedAt: new Date() },
      })
      .returning()

    return observation
  }

  static async deleteByDate(chartId: string, date: string): Promise<boolean> {
    const result = await db
      .delete(cycleObservationsTable)
      .where(and(eq(cycleObservationsTable.chartId, chartId), eq(cycleObservationsTable.date, date)))

    return (result.rowCount ?? 0) > 0
  }
}
