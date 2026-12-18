import { type AnyPgColumn, index, integer, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { z } from 'zod'

import { plannerVisibilities } from '@/lib/planner/planner-meta'

import { spacesTable } from './space-schema'
import { usersTable } from './user-schema'

export const plannerVisibilityEnum = pgEnum('planner_visibility', plannerVisibilities)

/**
 * Pasta do Planner. Pastas aninham (`parent_id`); ao apagar uma pasta, o que sobra dentro dela
 * (itens privados de outras pessoas) sobe um nível em vez de sumir. Pasta privada só existe para
 * quem a criou e tudo dentro dela também é privado.
 */
export const plannerFoldersTable = pgTable(
  'planner_folders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    spaceId: uuid('space_id')
      .notNull()
      .references(() => spacesTable.id, { onDelete: 'cascade' }),
    parentId: uuid('parent_id').references((): AnyPgColumn => plannerFoldersTable.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    visibility: plannerVisibilityEnum('visibility').notNull().default('private'),
    position: integer('position').notNull().default(0),
    createdBy: uuid('created_by').references(() => usersTable.id, { onDelete: 'set null' }),
    updatedBy: uuid('updated_by').references(() => usersTable.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at'),
  },
  table => [index('planner_folders_space_idx').on(table.spaceId)],
)

const folderNameSchema = z
  .string()
  .trim()
  .min(1, 'Dê um nome à pasta')
  .max(80, 'O nome da pasta deve ter no máximo 80 caracteres')

export const createPlannerFolderSchema = z.object({
  spaceId: z.uuid('Espaço inválido'),
  name: folderNameSchema,
  parentId: z.uuid('Pasta inválida').nullable().optional(),
  visibility: z.enum(plannerVisibilities).optional(),
})

export const updatePlannerFolderSchema = z.object({
  name: folderNameSchema.optional(),
  parentId: z.uuid('Pasta inválida').nullable().optional(),
  visibility: z.enum(plannerVisibilities).optional(),
})

export type PlannerFolder = typeof plannerFoldersTable.$inferSelect
export type NewPlannerFolder = typeof plannerFoldersTable.$inferInsert
export type CreatePlannerFolderValues = z.infer<typeof createPlannerFolderSchema>
export type UpdatePlannerFolderValues = z.infer<typeof updatePlannerFolderSchema>
