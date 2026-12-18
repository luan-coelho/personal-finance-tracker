import { sql } from 'drizzle-orm'
import { check, index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { z } from 'zod'

import { plannerVisibilities } from '@/lib/planner/planner-meta'

import { plannerVisibilityEnum } from './planner-folder-schema'
import { spacesTable } from './space-schema'
import { usersTable } from './user-schema'

/**
 * Rotina semanal: uma por pessoa em cada espaço. Privada por padrão; compartilhada, os membros do
 * espaço veem, mas só quem criou altera. Por isso some junto com a pessoa (`cascade`).
 */
export const plannerRoutinesTable = pgTable(
  'planner_routines',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    spaceId: uuid('space_id')
      .notNull()
      .references(() => spacesTable.id, { onDelete: 'cascade' }),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => usersTable.id, { onDelete: 'cascade' }),
    visibility: plannerVisibilityEnum('visibility').notNull().default('private'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at'),
  },
  table => [uniqueIndex('planner_routines_space_creator_idx').on(table.spaceId, table.createdBy)],
)

/**
 * Item da rotina: um horário que vale para um ou mais dias da semana (0 = domingo). Minutos desde
 * a meia-noite em Brasília; `end_minute` menor que `start_minute` termina no dia seguinte.
 */
export const plannerRoutineItemsTable = pgTable(
  'planner_routine_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    routineId: uuid('routine_id')
      .notNull()
      .references(() => plannerRoutinesTable.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    notes: text('notes'),
    weekdays: integer('weekdays').array().notNull(),
    startMinute: integer('start_minute').notNull(),
    endMinute: integer('end_minute'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at'),
  },
  table => [
    index('planner_routine_items_routine_idx').on(table.routineId),
    check('planner_routine_items_weekdays_check', sql`cardinality(${table.weekdays}) > 0`),
    check('planner_routine_items_start_check', sql`${table.startMinute} between 0 and 1439`),
    check(
      'planner_routine_items_end_check',
      sql`${table.endMinute} is null or (${table.endMinute} between 0 and 1439 and ${table.endMinute} <> ${table.startMinute})`,
    ),
  ],
)

const spaceIdSchema = z.uuid('Espaço inválido')
const weekdaySchema = z.number().int().min(0, 'Dia da semana inválido').max(6, 'Dia da semana inválido')
const minuteSchema = z.number('Horário inválido').int().min(0, 'Horário inválido').max(1439, 'Horário inválido')

const weekdaysSchema = z
  .array(weekdaySchema)
  .min(1, 'Escolha ao menos um dia')
  .transform(days => [...new Set(days)].sort((a, b) => a - b))

const itemFields = {
  title: z.string().trim().min(1, 'Escreva o que fazer').max(200, 'O item deve ter no máximo 200 caracteres'),
  notes: z.string().trim().max(2000, 'As notas devem ter no máximo 2000 caracteres').nullable(),
  weekdays: weekdaysSchema,
  startMinute: minuteSchema,
  endMinute: minuteSchema.nullable(),
}

function endDiffersFromStart(item: { startMinute: number; endMinute: number | null }) {
  return item.endMinute !== item.startMinute
}

const END_EQUALS_START = { error: 'O fim precisa ser diferente do início', path: ['endMinute'] }

export const createPlannerRoutineItemSchema = z
  .object({ spaceId: spaceIdSchema, ...itemFields })
  .refine(endDiffersFromStart, END_EQUALS_START)

/** Com `onlyWeekday`, a mudança vale só nesse dia (os outros ficam como estão) e `weekdays` é ignorado. */
export const updatePlannerRoutineItemSchema = z
  .object({ ...itemFields, onlyWeekday: weekdaySchema.optional() })
  .refine(endDiffersFromStart, END_EQUALS_START)

export const updatePlannerRoutineSchema = z.object({
  spaceId: spaceIdSchema,
  visibility: z.enum(plannerVisibilities),
})

export const copyPlannerRoutineDaySchema = z.object({
  spaceId: spaceIdSchema,
  from: weekdaySchema,
  to: weekdaysSchema,
})

export type PlannerRoutine = typeof plannerRoutinesTable.$inferSelect
export type PlannerRoutineItem = typeof plannerRoutineItemsTable.$inferSelect
export type CreatePlannerRoutineItemValues = z.infer<typeof createPlannerRoutineItemSchema>
export type UpdatePlannerRoutineItemValues = z.infer<typeof updatePlannerRoutineItemSchema>
export type UpdatePlannerRoutineValues = z.infer<typeof updatePlannerRoutineSchema>
export type CopyPlannerRoutineDayValues = z.infer<typeof copyPlannerRoutineDaySchema>
