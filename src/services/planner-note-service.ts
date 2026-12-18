import { and, desc, eq, isNull, or, sql } from 'drizzle-orm'

import { db } from '@/app/db'
import { type PlannerNote, type PlannerNoteSummary, plannerNotesTable } from '@/app/db/schemas/planner-note-schema'

import { likePattern } from '@/lib/planner/planner-api'
import type { PlannerVisibility } from '@/lib/planner/planner-meta'
import type { PlannerContext } from '@/lib/planner-access'
import { visibleIn } from '@/lib/planner-access'

const PREVIEW_LENGTH = 180

/** Colunas das listas: tudo menos o documento, com o começo do texto. */
const summaryColumns = {
  id: plannerNotesTable.id,
  spaceId: plannerNotesTable.spaceId,
  folderId: plannerNotesTable.folderId,
  title: plannerNotesTable.title,
  date: plannerNotesTable.date,
  pinned: plannerNotesTable.pinned,
  visibility: plannerNotesTable.visibility,
  createdBy: plannerNotesTable.createdBy,
  updatedBy: plannerNotesTable.updatedBy,
  createdAt: plannerNotesTable.createdAt,
  updatedAt: plannerNotesTable.updatedAt,
  // Uma linha só: quebras de bloco e espaços repetidos viram um espaço.
  preview: sql<string>`left(regexp_replace(${plannerNotesTable.contentText}, '[[:space:]]+', ' ', 'g'), ${PREVIEW_LENGTH})`,
}

const lastChange = sql`coalesce(${plannerNotesTable.updatedAt}, ${plannerNotesTable.createdAt})`

export class PlannerNoteService {
  /** Notas de uma pasta (`null` = "Sem pasta"), fixadas primeiro e depois as mexidas por último. */
  static async listByFolder(context: PlannerContext, folderId: string | null): Promise<PlannerNoteSummary[]> {
    return db
      .select(summaryColumns)
      .from(plannerNotesTable)
      .where(
        and(
          visibleIn(plannerNotesTable, context),
          folderId ? eq(plannerNotesTable.folderId, folderId) : isNull(plannerNotesTable.folderId),
        ),
      )
      .orderBy(desc(plannerNotesTable.pinned), desc(lastChange))
  }

  /** Notas do dia (as que têm `date` igual a ele). */
  static async listByDate(context: PlannerContext, date: string): Promise<PlannerNoteSummary[]> {
    return db
      .select(summaryColumns)
      .from(plannerNotesTable)
      .where(and(visibleIn(plannerNotesTable, context), eq(plannerNotesTable.date, date)))
      .orderBy(desc(plannerNotesTable.pinned), desc(lastChange))
  }

  static async findById(id: string): Promise<PlannerNote | null> {
    const [note] = await db.select().from(plannerNotesTable).where(eq(plannerNotesTable.id, id)).limit(1)
    return note ?? null
  }

  static async create(
    context: PlannerContext,
    values: { folderId: string | null; title: string; date: string | null; visibility: PlannerVisibility },
  ): Promise<PlannerNote> {
    const [note] = await db
      .insert(plannerNotesTable)
      .values({
        ...values,
        spaceId: context.spaceId,
        content: { type: 'doc', content: [{ type: 'paragraph' }] },
        createdBy: context.userId,
        updatedBy: context.userId,
      })
      .returning()
    return note
  }

  static async update(
    id: string,
    userId: string,
    values: Partial<
      Pick<PlannerNote, 'title' | 'content' | 'contentText' | 'folderId' | 'date' | 'pinned' | 'visibility'>
    >,
  ): Promise<PlannerNote | null> {
    const [note] = await db
      .update(plannerNotesTable)
      .set({ ...values, updatedBy: userId, updatedAt: new Date() })
      .where(eq(plannerNotesTable.id, id))
      .returning()
    return note ?? null
  }

  static async delete(id: string) {
    await db.delete(plannerNotesTable).where(eq(plannerNotesTable.id, id))
  }

  /** Busca sem acento e sem diferenciar maiúsculas no título e no texto. */
  static async search(context: PlannerContext, query: string, limit = 30): Promise<PlannerNoteSummary[]> {
    const pattern = likePattern(query)
    return db
      .select(summaryColumns)
      .from(plannerNotesTable)
      .where(
        and(
          visibleIn(plannerNotesTable, context),
          or(
            sql`unaccent(${plannerNotesTable.title}) ilike unaccent(${pattern})`,
            sql`unaccent(${plannerNotesTable.contentText}) ilike unaccent(${pattern})`,
          ),
        ),
      )
      .orderBy(desc(lastChange))
      .limit(limit)
  }
}
