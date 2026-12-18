import { and, asc, desc, eq, gte, isNotNull, isNull, lt, lte, or, type SQL, sql } from 'drizzle-orm'

import { db } from '@/app/db'
import { type PlannerTask, plannerTasksTable } from '@/app/db/schemas/planner-task-schema'
import { spaceMembersTable } from '@/app/db/schemas/space-member-schema'
import { spacesTable } from '@/app/db/schemas/space-schema'

import { addDays, type IsoDate } from '@/lib/planner/iso-date'
import { likePattern } from '@/lib/planner/planner-api'
import type { PlannerRecurrence, PlannerVisibility } from '@/lib/planner/planner-meta'
import { nextOccurrence } from '@/lib/planner/recurrence'
import { isOverdue } from '@/lib/planner/task-buckets'
import type { PlannerContext } from '@/lib/planner-access'
import { visibleIn } from '@/lib/planner-access'

/** Quantas concluídas recentes aparecem no fim da lista de uma pasta. */
const FOLDER_DONE_DAYS = 14

export interface TaskValues {
  title: string
  notes: string | null
  folderId: string | null
  doDate: IsoDate | null
  dueDate: IsoDate | null
  recurrence: PlannerRecurrence | null
  visibility: PlannerVisibility
}

export interface DigestCount {
  today: number
  overdue: number
}

const open = isNull(plannerTasksTable.completedAt)

const order = [asc(plannerTasksTable.position), asc(plannerTasksTable.createdAt)]

export class PlannerTaskService {
  /**
   * Tarefas do dia `day`: marcadas para ele (fazer ou prazo), concluídas nele e, se `day` for
   * hoje, as abertas atrasadas. O agrupamento em seções é de `dayBuckets`.
   */
  static async listForDay(context: PlannerContext, day: IsoDate, today: IsoDate): Promise<PlannerTask[]> {
    const conditions: SQL[] = [
      eq(plannerTasksTable.doDate, day),
      eq(plannerTasksTable.dueDate, day),
      eq(plannerTasksTable.completedOn, day),
    ]
    if (day === today) {
      conditions.push(and(open, or(lt(plannerTasksTable.doDate, day), lt(plannerTasksTable.dueDate, day))) as SQL)
    }

    return db
      .select()
      .from(plannerTasksTable)
      .where(and(visibleIn(plannerTasksTable, context), or(...conditions)))
      .orderBy(...order)
  }

  /** Todas as abertas do espaço (Próximos e Algum dia saem daqui). */
  static async listOpen(context: PlannerContext): Promise<PlannerTask[]> {
    return db
      .select()
      .from(plannerTasksTable)
      .where(and(visibleIn(plannerTasksTable, context), open))
      .orderBy(...order)
  }

  /** Abertas da pasta (`null` = "Sem pasta") e as concluídas nas últimas duas semanas. */
  static async listByFolder(context: PlannerContext, folderId: string | null, today: IsoDate): Promise<PlannerTask[]> {
    return db
      .select()
      .from(plannerTasksTable)
      .where(
        and(
          visibleIn(plannerTasksTable, context),
          folderId ? eq(plannerTasksTable.folderId, folderId) : isNull(plannerTasksTable.folderId),
          or(open, gte(plannerTasksTable.completedOn, addDays(today, -FOLDER_DONE_DAYS))),
        ),
      )
      .orderBy(...order)
  }

  static async findById(id: string): Promise<PlannerTask | null> {
    const [task] = await db.select().from(plannerTasksTable).where(eq(plannerTasksTable.id, id)).limit(1)
    return task ?? null
  }

  /** Nova tarefa entra no fim da lista do espaço. */
  static async create(context: PlannerContext, values: TaskValues): Promise<PlannerTask> {
    const [task] = await db
      .insert(plannerTasksTable)
      .values({
        ...values,
        spaceId: context.spaceId,
        position: sql`(select coalesce(max(${plannerTasksTable.position}), 0) + 1 from ${plannerTasksTable} where ${plannerTasksTable.spaceId} = ${context.spaceId})`,
        createdBy: context.userId,
        updatedBy: context.userId,
      })
      .returning()
    return task
  }

  static async update(id: string, userId: string, values: Partial<TaskValues & { position: number }>) {
    const [task] = await db
      .update(plannerTasksTable)
      .set({ ...values, updatedBy: userId, updatedAt: new Date() })
      .where(eq(plannerTasksTable.id, id))
      .returning()
    return task ?? null
  }

  static async delete(id: string) {
    await db.delete(plannerTasksTable).where(eq(plannerTasksTable.id, id))
  }

  /**
   * Conclui a tarefa. Se for recorrente, cria a próxima ocorrência (uma só, mesmo concluindo de
   * novo depois de desfazer): mesma série, `generated_from_id` = esta, datas pela regra.
   */
  static async complete(
    task: PlannerTask,
    userId: string,
    today: IsoDate,
  ): Promise<{ task: PlannerTask; next: PlannerTask | null }> {
    return db.transaction(async tx => {
      const [done] = await tx
        .update(plannerTasksTable)
        .set({
          completedAt: new Date(),
          completedOn: today,
          completedBy: userId,
          ...(task.recurrence ? { seriesId: task.seriesId ?? task.id } : {}),
        })
        .where(and(eq(plannerTasksTable.id, task.id), open))
        .returning()
      if (!done) return { task, next: null }
      if (!done.recurrence) return { task: done, next: null }

      const [existing] = await tx
        .select()
        .from(plannerTasksTable)
        .where(eq(plannerTasksTable.generatedFromId, done.id))
        .limit(1)
      if (existing) return { task: done, next: existing }

      const dates = nextOccurrence({ doDate: done.doDate, dueDate: done.dueDate }, done.recurrence, today)
      if (!dates) return { task: done, next: null }

      const [next] = await tx
        .insert(plannerTasksTable)
        .values({
          spaceId: done.spaceId,
          folderId: done.folderId,
          title: done.title,
          notes: done.notes,
          doDate: dates.doDate,
          dueDate: dates.dueDate,
          recurrence: done.recurrence,
          seriesId: done.seriesId ?? done.id,
          generatedFromId: done.id,
          position: done.position,
          visibility: done.visibility,
          // Continua de quem criou a série: a privada segue visível para a mesma pessoa.
          createdBy: done.createdBy,
        })
        .returning()
      return { task: done, next }
    })
  }

  /**
   * Desfaz a conclusão. A próxima ocorrência criada por ela some, desde que ninguém a tenha
   * editado (`updated_at` nulo) nem concluído.
   */
  static async uncomplete(
    task: PlannerTask,
    userId: string,
  ): Promise<{ task: PlannerTask; removedNextId: string | null }> {
    return db.transaction(async tx => {
      const [reopened] = await tx
        .update(plannerTasksTable)
        .set({ completedAt: null, completedOn: null, completedBy: null, updatedBy: userId, updatedAt: new Date() })
        .where(eq(plannerTasksTable.id, task.id))
        .returning()

      const [removed] = await tx
        .delete(plannerTasksTable)
        .where(and(eq(plannerTasksTable.generatedFromId, task.id), open, isNull(plannerTasksTable.updatedAt)))
        .returning({ id: plannerTasksTable.id })

      return { task: reopened ?? task, removedNextId: removed?.id ?? null }
    })
  }

  static async search(context: PlannerContext, query: string, limit = 30): Promise<PlannerTask[]> {
    const pattern = likePattern(query)
    return db
      .select()
      .from(plannerTasksTable)
      .where(
        and(
          visibleIn(plannerTasksTable, context),
          or(
            sql`unaccent(${plannerTasksTable.title}) ilike unaccent(${pattern})`,
            sql`unaccent(coalesce(${plannerTasksTable.notes}, '')) ilike unaccent(${pattern})`,
          ),
        ),
      )
      .orderBy(asc(plannerTasksTable.completedAt), desc(plannerTasksTable.createdAt))
      .limit(limit)
  }

  /**
   * Para o resumo da manhã: por pessoa, quantas tarefas abertas **criadas por ela** são de hoje e
   * quantas estão atrasadas, só nos espaços de que ela ainda participa.
   */
  static async digestCountsByUser(today: IsoDate): Promise<Map<string, DigestCount>> {
    const stillMember = sql`(
      exists (select 1 from ${spacesTable} where ${spacesTable.id} = ${plannerTasksTable.spaceId} and ${spacesTable.ownerId} = ${plannerTasksTable.createdBy})
      or exists (select 1 from ${spaceMembersTable} where ${spaceMembersTable.spaceId} = ${plannerTasksTable.spaceId} and ${spaceMembersTable.userId} = ${plannerTasksTable.createdBy})
    )`

    const rows = await db
      .select({
        createdBy: plannerTasksTable.createdBy,
        doDate: plannerTasksTable.doDate,
        dueDate: plannerTasksTable.dueDate,
      })
      .from(plannerTasksTable)
      .where(
        and(
          open,
          isNotNull(plannerTasksTable.createdBy),
          or(lte(plannerTasksTable.doDate, today), lte(plannerTasksTable.dueDate, today)),
          stillMember,
        ),
      )

    const counts = new Map<string, DigestCount>()
    for (const row of rows) {
      if (!row.createdBy) continue
      const count = counts.get(row.createdBy) ?? { today: 0, overdue: 0 }
      const late = isOverdue({ ...row, id: '', completedOn: null, position: 0, createdAt: '' }, today)
      if (late) count.overdue += 1
      else count.today += 1
      counts.set(row.createdBy, count)
    }
    return counts
  }
}
