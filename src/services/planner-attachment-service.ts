import { and, eq, inArray, lt, notInArray } from 'drizzle-orm'

import { db } from '@/app/db'
import {
  type NewPlannerAttachment,
  type PlannerAttachment,
  plannerAttachmentsTable,
} from '@/app/db/schemas/planner-attachment-schema'

import { deleteAttachments } from '@/lib/planner/attachment-storage'

/**
 * Imagem tirada da nota só é apagada depois de uma hora: um salvamento automático que saiu antes
 * do upload terminar não apaga a imagem recém-colada, e o "desfazer" logo depois ainda a encontra.
 */
const ORPHAN_GRACE_MS = 60 * 60 * 1000

export class PlannerAttachmentService {
  static async create(values: NewPlannerAttachment): Promise<PlannerAttachment> {
    const [attachment] = await db.insert(plannerAttachmentsTable).values(values).returning()
    return attachment
  }

  static async findById(id: string): Promise<PlannerAttachment | null> {
    const [attachment] = await db
      .select()
      .from(plannerAttachmentsTable)
      .where(eq(plannerAttachmentsTable.id, id))
      .limit(1)
    return attachment ?? null
  }

  static async listPathnamesByNote(noteId: string): Promise<string[]> {
    const rows = await db
      .select({ pathname: plannerAttachmentsTable.blobPathname })
      .from(plannerAttachmentsTable)
      .where(eq(plannerAttachmentsTable.noteId, noteId))
    return rows.map(row => row.pathname)
  }

  /** Apaga (registro e arquivo) as imagens da nota que o texto não usa mais há mais de uma hora. */
  static async deleteOrphans(noteId: string, referencedIds: Set<string>) {
    const conditions = [
      eq(plannerAttachmentsTable.noteId, noteId),
      lt(plannerAttachmentsTable.createdAt, new Date(Date.now() - ORPHAN_GRACE_MS)),
    ]
    if (referencedIds.size > 0) conditions.push(notInArray(plannerAttachmentsTable.id, [...referencedIds]))

    const removed = await db
      .delete(plannerAttachmentsTable)
      .where(and(...conditions))
      .returning({ pathname: plannerAttachmentsTable.blobPathname })
    await deleteAttachments(removed.map(row => row.pathname))
  }

  static async deleteByIds(ids: string[]) {
    if (ids.length === 0) return
    const removed = await db
      .delete(plannerAttachmentsTable)
      .where(inArray(plannerAttachmentsTable.id, ids))
      .returning({ pathname: plannerAttachmentsTable.blobPathname })
    await deleteAttachments(removed.map(row => row.pathname))
  }
}
