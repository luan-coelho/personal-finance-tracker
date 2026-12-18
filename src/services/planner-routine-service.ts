import { asc, eq, getTableColumns, inArray, sql } from 'drizzle-orm'

import { db } from '@/app/db'
import {
  type PlannerRoutine,
  type PlannerRoutineItem,
  plannerRoutineItemsTable,
  plannerRoutinesTable,
} from '@/app/db/schemas/planner-routine-schema'
import { spaceMembersTable } from '@/app/db/schemas/space-member-schema'
import { spacesTable } from '@/app/db/schemas/space-schema'
import { usersTable } from '@/app/db/schemas/user-schema'

import type { PlannerVisibility } from '@/lib/planner/planner-meta'
import { copyWeekday, splitWeekday } from '@/lib/planner/routine'
import { canEditRoutine, type PlannerContext, visibleIn } from '@/lib/planner-access'

export interface RoutineItemValues {
  title: string
  notes: string | null
  weekdays: number[]
  startMinute: number
  endMinute: number | null
}

export type PlannerRoutineWithItems = PlannerRoutine & {
  ownerName: string
  canEdit: boolean
  items: PlannerRoutineItem[]
}

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

/** Rotina de quem pede no espaço; nasce no primeiro uso. */
async function ensureOwnRoutine(
  tx: Transaction,
  context: PlannerContext,
  values: { visibility?: PlannerVisibility } = {},
): Promise<PlannerRoutine> {
  const [routine] = await tx
    .insert(plannerRoutinesTable)
    .values({ spaceId: context.spaceId, createdBy: context.userId, ...values })
    .onConflictDoUpdate({
      target: [plannerRoutinesTable.spaceId, plannerRoutinesTable.createdBy],
      set: { ...values, updatedAt: new Date() },
    })
    .returning()
  return routine
}

export class PlannerRoutineService {
  /** A própria rotina (primeiro) e as compartilhadas por quem ainda participa do espaço. */
  static async list(context: PlannerContext): Promise<PlannerRoutineWithItems[]> {
    const stillMember = sql`(
      exists (select 1 from ${spacesTable} where ${spacesTable.id} = ${plannerRoutinesTable.spaceId} and ${spacesTable.ownerId} = ${plannerRoutinesTable.createdBy})
      or exists (select 1 from ${spaceMembersTable} where ${spaceMembersTable.spaceId} = ${plannerRoutinesTable.spaceId} and ${spaceMembersTable.userId} = ${plannerRoutinesTable.createdBy})
    )`

    const routines = await db
      .select({ ...getTableColumns(plannerRoutinesTable), ownerName: usersTable.name })
      .from(plannerRoutinesTable)
      .innerJoin(usersTable, eq(usersTable.id, plannerRoutinesTable.createdBy))
      .where(sql`${visibleIn(plannerRoutinesTable, context)} and ${stillMember}`)
      .orderBy(asc(usersTable.name))
    if (routines.length === 0) return []

    const items = await db
      .select()
      .from(plannerRoutineItemsTable)
      .where(
        inArray(
          plannerRoutineItemsTable.routineId,
          routines.map(routine => routine.id),
        ),
      )

    return routines
      .map(routine => ({
        ...routine,
        canEdit: canEditRoutine(context, routine),
        items: items.filter(item => item.routineId === routine.id),
      }))
      .sort((a, b) => Number(b.canEdit) - Number(a.canEdit))
  }

  static async setVisibility(context: PlannerContext, visibility: PlannerVisibility): Promise<PlannerRoutine> {
    return db.transaction(tx => ensureOwnRoutine(tx, context, { visibility }))
  }

  /** Item com o espaço, o dono e a visibilidade da rotina dele, para conferir o acesso. */
  static async findItem(id: string) {
    const [item] = await db
      .select({
        ...getTableColumns(plannerRoutineItemsTable),
        spaceId: plannerRoutinesTable.spaceId,
        visibility: plannerRoutinesTable.visibility,
        createdBy: plannerRoutinesTable.createdBy,
      })
      .from(plannerRoutineItemsTable)
      .innerJoin(plannerRoutinesTable, eq(plannerRoutinesTable.id, plannerRoutineItemsTable.routineId))
      .where(eq(plannerRoutineItemsTable.id, id))
      .limit(1)
    return item ?? null
  }

  static async createItem(context: PlannerContext, values: RoutineItemValues): Promise<PlannerRoutineItem> {
    return db.transaction(async tx => {
      const routine = await ensureOwnRoutine(tx, context)
      const [item] = await tx
        .insert(plannerRoutineItemsTable)
        .values({ ...values, routineId: routine.id })
        .returning()
      return item
    })
  }

  static async updateItem(id: string, values: Partial<RoutineItemValues>): Promise<PlannerRoutineItem | null> {
    const [item] = await db
      .update(plannerRoutineItemsTable)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(plannerRoutineItemsTable.id, id))
      .returning()
    return item ?? null
  }

  /**
   * Altera o item só em `weekday`: o dia sai do original e ganha um item próprio com os novos
   * valores. Se o item já era só daquele dia, altera ele mesmo.
   */
  static async updateItemOnWeekday(
    item: PlannerRoutineItem,
    weekday: number,
    values: Omit<RoutineItemValues, 'weekdays'>,
  ): Promise<PlannerRoutineItem | null> {
    const remaining = splitWeekday(item.weekdays, weekday)
    if (remaining.length === 0) return PlannerRoutineService.updateItem(item.id, { ...values, weekdays: [weekday] })

    return db.transaction(async tx => {
      await tx
        .update(plannerRoutineItemsTable)
        .set({ weekdays: remaining, updatedAt: new Date() })
        .where(eq(plannerRoutineItemsTable.id, item.id))
      const [created] = await tx
        .insert(plannerRoutineItemsTable)
        .values({ ...values, weekdays: [weekday], routineId: item.routineId })
        .returning()
      return created
    })
  }

  static async deleteItem(id: string) {
    await db.delete(plannerRoutineItemsTable).where(eq(plannerRoutineItemsTable.id, id))
  }

  /** Tira o item só de `weekday`; sem nenhum dia sobrando, exclui. */
  static async deleteItemOnWeekday(item: PlannerRoutineItem, weekday: number) {
    const remaining = splitWeekday(item.weekdays, weekday)
    if (remaining.length === 0) await PlannerRoutineService.deleteItem(item.id)
    else await PlannerRoutineService.updateItem(item.id, { weekdays: remaining })
  }

  /** Deixa os dias `to` iguais ao dia `from` na própria rotina. */
  static async copyDay(context: PlannerContext, from: number, to: number[]) {
    await db.transaction(async tx => {
      const routine = await ensureOwnRoutine(tx, context)
      // Trava os itens: duas cópias ao mesmo tempo não se atropelam.
      const items = await tx
        .select({ id: plannerRoutineItemsTable.id, weekdays: plannerRoutineItemsTable.weekdays })
        .from(plannerRoutineItemsTable)
        .where(eq(plannerRoutineItemsTable.routineId, routine.id))
        .for('update')

      const { updates, deletedIds } = copyWeekday(items, from, to)
      for (const { id, weekdays } of updates) {
        await tx
          .update(plannerRoutineItemsTable)
          .set({ weekdays, updatedAt: new Date() })
          .where(eq(plannerRoutineItemsTable.id, id))
      }
      if (deletedIds.length > 0) {
        await tx.delete(plannerRoutineItemsTable).where(inArray(plannerRoutineItemsTable.id, deletedIds))
      }
    })
  }
}
