import { index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'

import { plannerNotesTable } from './planner-note-schema'
import { spacesTable } from './space-schema'
import { usersTable } from './user-schema'

/**
 * Imagem de uma nota do Planner. O arquivo fica no armazenamento de blobs; o navegador só o vê por
 * `/api/planner/attachments/{id}`, que confere se quem pede pode ver a nota.
 */
export const plannerAttachmentsTable = pgTable(
  'planner_attachments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    spaceId: uuid('space_id')
      .notNull()
      .references(() => spacesTable.id, { onDelete: 'cascade' }),
    noteId: uuid('note_id')
      .notNull()
      .references(() => plannerNotesTable.id, { onDelete: 'cascade' }),
    blobPathname: text('blob_pathname').notNull(),
    contentType: text('content_type').notNull(),
    size: integer('size').notNull(),
    width: integer('width'),
    height: integer('height'),
    createdBy: uuid('created_by').references(() => usersTable.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  table => [index('planner_attachments_note_idx').on(table.noteId)],
)

export type PlannerAttachment = typeof plannerAttachmentsTable.$inferSelect
export type NewPlannerAttachment = typeof plannerAttachmentsTable.$inferInsert
