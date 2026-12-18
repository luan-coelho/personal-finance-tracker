import { boolean, date, index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { z } from 'zod'

import { plannerVisibilities } from '@/lib/planner/planner-meta'

import { plannerFoldersTable, plannerVisibilityEnum } from './planner-folder-schema'
import { spacesTable } from './space-schema'
import { usersTable } from './user-schema'

/** Documento do editor (JSON do Tiptap/ProseMirror). */
export interface PlannerNoteContent {
  type: 'doc'
  content?: unknown[]
  [key: string]: unknown
}

/**
 * Nota do Planner: texto rico com checklists e imagens. Pode morar numa pasta (ou em "Sem pasta")
 * e ter uma data, que a faz aparecer em "Hoje" naquele dia. `content_text` guarda o texto puro
 * para a busca e a prévia da lista.
 */
export const plannerNotesTable = pgTable(
  'planner_notes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    spaceId: uuid('space_id')
      .notNull()
      .references(() => spacesTable.id, { onDelete: 'cascade' }),
    folderId: uuid('folder_id').references(() => plannerFoldersTable.id, { onDelete: 'set null' }),
    title: text('title').notNull().default(''),
    content: jsonb('content').$type<PlannerNoteContent>(),
    contentText: text('content_text').notNull().default(''),
    date: date('date', { mode: 'string' }),
    pinned: boolean('pinned').notNull().default(false),
    visibility: plannerVisibilityEnum('visibility').notNull().default('private'),
    createdBy: uuid('created_by').references(() => usersTable.id, { onDelete: 'set null' }),
    updatedBy: uuid('updated_by').references(() => usersTable.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at'),
  },
  table => [
    index('planner_notes_space_date_idx').on(table.spaceId, table.date),
    index('planner_notes_folder_idx').on(table.folderId),
  ],
)

/** Limite do JSON da nota: as imagens são só referências, então texto de sobra. */
const MAX_CONTENT_BYTES = 512 * 1024

const contentSchema = z
  .looseObject({ type: z.literal('doc'), content: z.array(z.unknown()).optional() })
  .refine(value => JSON.stringify(value).length <= MAX_CONTENT_BYTES, 'A nota ficou grande demais')

const titleSchema = z.string().trim().max(200, 'O título deve ter no máximo 200 caracteres')

export const createPlannerNoteSchema = z.object({
  spaceId: z.uuid('Espaço inválido'),
  folderId: z.uuid('Pasta inválida').nullable().optional(),
  title: titleSchema.optional(),
  date: z.iso.date('Data deve estar no formato AAAA-MM-DD').nullable().optional(),
  visibility: z.enum(plannerVisibilities).optional(),
})

export const updatePlannerNoteSchema = z.object({
  title: titleSchema.optional(),
  content: contentSchema.nullable().optional(),
  contentText: z.string().max(200_000).optional(),
  folderId: z.uuid('Pasta inválida').nullable().optional(),
  date: z.iso.date('Data deve estar no formato AAAA-MM-DD').nullable().optional(),
  pinned: z.boolean().optional(),
  visibility: z.enum(plannerVisibilities).optional(),
})

export type PlannerNote = typeof plannerNotesTable.$inferSelect
export type NewPlannerNote = typeof plannerNotesTable.$inferInsert
export type CreatePlannerNoteValues = z.infer<typeof createPlannerNoteSchema>
export type UpdatePlannerNoteValues = z.infer<typeof updatePlannerNoteSchema>

/** Nota nas listas: sem o documento, com o começo do texto. */
export type PlannerNoteSummary = Omit<PlannerNote, 'content' | 'contentText'> & { preview: string }
