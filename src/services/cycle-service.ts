import { and, asc, eq, gt, lte } from 'drizzle-orm'

import { db } from '@/app/db'
import { type Cycle, type CycleWithBounds, cyclesTable, type NewCycle } from '@/app/db/schemas/cycle-schema'

/** Liga cada ciclo ao dia 1 do seguinte; a lista sai do mais recente para o mais antigo. */
function withBounds(cyclesAscending: Cycle[]): CycleWithBounds[] {
  return cyclesAscending
    .map((cycle, index) => ({ ...cycle, nextStartDate: cyclesAscending[index + 1]?.startDate ?? null }))
    .reverse()
}

export class CycleService {
  static async listByChart(chartId: string): Promise<CycleWithBounds[]> {
    const cycles = await db
      .select()
      .from(cyclesTable)
      .where(eq(cyclesTable.chartId, chartId))
      .orderBy(asc(cyclesTable.startDate))

    return withBounds(cycles)
  }

  static async findById(id: string): Promise<Cycle | null> {
    const [cycle] = await db.select().from(cyclesTable).where(eq(cyclesTable.id, id)).limit(1)

    return cycle || null
  }

  /** O ciclo com o mesmo gráfico e o dia 1 informado. */
  static async findByStartDate(chartId: string, startDate: string): Promise<Cycle | null> {
    const [cycle] = await db
      .select()
      .from(cyclesTable)
      .where(and(eq(cyclesTable.chartId, chartId), eq(cyclesTable.startDate, startDate)))
      .limit(1)

    return cycle || null
  }

  /** Dia 1 do ciclo seguinte ao que começa em `startDate`, se houver. */
  static async findNextStartDate(chartId: string, startDate: string): Promise<string | null> {
    const [next] = await db
      .select({ startDate: cyclesTable.startDate })
      .from(cyclesTable)
      .where(and(eq(cyclesTable.chartId, chartId), gt(cyclesTable.startDate, startDate)))
      .orderBy(asc(cyclesTable.startDate))
      .limit(1)

    return next?.startDate ?? null
  }

  /** Ciclo que contém a data: o de dia 1 mais recente até ela. */
  static async findContaining(chartId: string, date: string): Promise<Cycle | null> {
    const cycles = await db
      .select()
      .from(cyclesTable)
      .where(and(eq(cyclesTable.chartId, chartId), lte(cyclesTable.startDate, date)))
      .orderBy(asc(cyclesTable.startDate))

    return cycles.at(-1) ?? null
  }

  static async create(data: NewCycle): Promise<Cycle> {
    const [cycle] = await db
      .insert(cyclesTable)
      .values({ ...data, createdAt: new Date() })
      .returning()

    return cycle
  }

  static async update(id: string, data: Partial<Omit<NewCycle, 'id' | 'chartId'>>): Promise<Cycle | null> {
    const [cycle] = await db
      .update(cyclesTable)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(cyclesTable.id, id))
      .returning()

    return cycle || null
  }

  static async delete(id: string): Promise<boolean> {
    const result = await db.delete(cyclesTable).where(eq(cyclesTable.id, id))

    return (result.rowCount ?? 0) > 0
  }
}
