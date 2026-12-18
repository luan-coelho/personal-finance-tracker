import { sql } from 'drizzle-orm'
import { type AnyPgColumn, date, index, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { z } from 'zod'

import { type PlannerRecurrence, plannerVisibilities, recurrenceFrequencies } from '@/lib/planner/planner-meta'

import { plannerFoldersTable, plannerVisibilityEnum } from './planner-folder-schema'
import { spacesTable } from './space-schema'
import { usersTable } from './user-schema'

/**
 * Tarefa do Planner. Duas datas opcionais: `do_date` ("Fazer em", quando aparece em Hoje) e
 * `due_date` (prazo de entrega, pode estar a meses ou anos). Sem nenhuma, fica em "Algum dia".
 * Ao concluir uma recorrente, a próxima ocorrência nasce com o mesmo `series_id` e
 * `generated_from_id` apontando para esta.
 */
export const plannerTasksTable = pgTable(
  'planner_tasks',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    spaceId: uuid('space_id')
      .notNull()
      .references(() => spacesTable.id, { onDelete: 'cascade' }),
    folderId: uuid('folder_id').references(() => plannerFoldersTable.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    notes: text('notes'),
    doDate: date('do_date', { mode: 'string' }),
    dueDate: date('due_date', { mode: 'string' }),
    completedAt: timestamp('completed_at'),
    /** Dia (no Brasil) em que foi concluída: põe a tarefa entre as concluídas daquele dia. */
    completedOn: date('completed_on', { mode: 'string' }),
    completedBy: uuid('completed_by').references(() => usersTable.id, { onDelete: 'set null' }),
    recurrence: jsonb('recurrence').$type<PlannerRecurrence>(),
    seriesId: uuid('series_id'),
    generatedFromId: uuid('generated_from_id').references((): AnyPgColumn => plannerTasksTable.id, {
      onDelete: 'set null',
    }),
    position: integer('position').notNull().default(0),
    visibility: plannerVisibilityEnum('visibility').notNull().default('private'),
    createdBy: uuid('created_by').references(() => usersTable.id, { onDelete: 'set null' }),
    updatedBy: uuid('updated_by').references(() => usersTable.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at'),
  },
  table => [
    index('planner_tasks_space_do_date_idx').on(table.spaceId, table.doDate).where(sql`${table.completedAt} is null`),
    index('planner_tasks_space_due_date_idx').on(table.spaceId, table.dueDate).where(sql`${table.completedAt} is null`),
    index('planner_tasks_folder_idx').on(table.folderId),
    index('planner_tasks_generated_from_idx').on(table.generatedFromId),
  ],
)

const isoDateSchema = z.iso.date('Data deve estar no formato AAAA-MM-DD')

export const plannerRecurrenceSchema = z.object({
  freq: z.enum(recurrenceFrequencies),
  interval: z.number().int().min(1, 'O intervalo mínimo é 1').max(999, 'Intervalo grande demais'),
  weekdays: z.array(z.number().int().min(0).max(6)).max(7).optional(),
})

const taskFields = {
  title: z.string().trim().min(1, 'Escreva a tarefa').max(300, 'A tarefa deve ter no máximo 300 caracteres'),
  notes: z.string().trim().max(5000, 'As notas devem ter no máximo 5000 caracteres').nullable(),
  folderId: z.uuid('Pasta inválida').nullable(),
  doDate: isoDateSchema.nullable(),
  dueDate: isoDateSchema.nullable(),
  recurrence: plannerRecurrenceSchema.nullable(),
  visibility: z.enum(plannerVisibilities),
}

export const createPlannerTaskSchema = z.object({
  spaceId: z.uuid('Espaço inválido'),
  title: taskFields.title,
  notes: taskFields.notes.optional(),
  folderId: taskFields.folderId.optional(),
  doDate: taskFields.doDate.optional(),
  dueDate: taskFields.dueDate.optional(),
  recurrence: taskFields.recurrence.optional(),
  visibility: taskFields.visibility.optional(),
})

export const updatePlannerTaskSchema = z.object({
  title: taskFields.title.optional(),
  notes: taskFields.notes.optional(),
  folderId: taskFields.folderId.optional(),
  doDate: taskFields.doDate.optional(),
  dueDate: taskFields.dueDate.optional(),
  recurrence: taskFields.recurrence.optional(),
  visibility: taskFields.visibility.optional(),
  position: z.number().int().min(0).max(1_000_000).optional(),
})

export type PlannerTask = typeof plannerTasksTable.$inferSelect
export type NewPlannerTask = typeof plannerTasksTable.$inferInsert
export type CreatePlannerTaskValues = z.infer<typeof createPlannerTaskSchema>
export type UpdatePlannerTaskValues = z.infer<typeof updatePlannerTaskSchema>
