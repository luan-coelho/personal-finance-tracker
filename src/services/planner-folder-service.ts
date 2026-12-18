import { and, asc, eq, inArray, ne, or, type SQL, sql } from 'drizzle-orm'
import type { AnyPgColumn } from 'drizzle-orm/pg-core'

import { db } from '@/app/db'
import { plannerAttachmentsTable } from '@/app/db/schemas/planner-attachment-schema'
import { type PlannerFolder, plannerFoldersTable } from '@/app/db/schemas/planner-folder-schema'
import { plannerNotesTable } from '@/app/db/schemas/planner-note-schema'
import { plannerTasksTable } from '@/app/db/schemas/planner-task-schema'

import type { PlannerVisibility } from '@/lib/planner/planner-meta'
import type { PlannerContext } from '@/lib/planner-access'
import { visibleIn } from '@/lib/planner-access'

export interface FolderNode {
  id: string
  parentId: string | null
}

/** Ids de `rootId` e de todas as pastas abaixo dela. */
export function descendantIds(folders: FolderNode[], rootId: string): string[] {
  const children = new Map<string, string[]>()
  for (const folder of folders) {
    if (!folder.parentId) continue
    children.set(folder.parentId, [...(children.get(folder.parentId) ?? []), folder.id])
  }

  const result: string[] = []
  const queue = [rootId]
  while (queue.length > 0) {
    const id = queue.shift() as string
    if (result.includes(id)) continue
    result.push(id)
    queue.push(...(children.get(id) ?? []))
  }
  return result
}

/** Condição: itens que a pessoa do contexto pode alterar (privados dela; compartilhados se não for visualizadora). */
export function editableBy(table: { visibility: AnyPgColumn; createdBy: AnyPgColumn }, context: PlannerContext): SQL {
  const own = and(eq(table.visibility, 'private'), eq(table.createdBy, context.userId)) as SQL
  return context.role === 'viewer' ? own : (or(own, eq(table.visibility, 'shared')) as SQL)
}

export class PlannerFolderService {
  static async listVisible(context: PlannerContext): Promise<PlannerFolder[]> {
    return db
      .select()
      .from(plannerFoldersTable)
      .where(visibleIn(plannerFoldersTable, context))
      .orderBy(asc(plannerFoldersTable.position), asc(sql`lower(${plannerFoldersTable.name})`))
  }

  static async findById(id: string): Promise<PlannerFolder | null> {
    const [folder] = await db.select().from(plannerFoldersTable).where(eq(plannerFoldersTable.id, id)).limit(1)
    return folder ?? null
  }

  /** Árvore inteira do espaço (só ids), para achar descendentes e evitar ciclos ao mover. */
  static async listStructure(spaceId: string): Promise<FolderNode[]> {
    return db
      .select({ id: plannerFoldersTable.id, parentId: plannerFoldersTable.parentId })
      .from(plannerFoldersTable)
      .where(eq(plannerFoldersTable.spaceId, spaceId))
  }

  static async create(
    context: PlannerContext,
    values: { name: string; parentId: string | null; visibility: PlannerVisibility },
  ): Promise<PlannerFolder> {
    const [folder] = await db
      .insert(plannerFoldersTable)
      .values({ ...values, spaceId: context.spaceId, createdBy: context.userId, updatedBy: context.userId })
      .returning()
    return folder
  }

  static async update(
    id: string,
    userId: string,
    values: Partial<Pick<PlannerFolder, 'name' | 'parentId' | 'visibility'>>,
  ): Promise<PlannerFolder | null> {
    const [folder] = await db
      .update(plannerFoldersTable)
      .set({ ...values, updatedBy: userId, updatedAt: new Date() })
      .where(eq(plannerFoldersTable.id, id))
      .returning()
    return folder ?? null
  }

  /** Há pasta, nota ou tarefa de outra pessoa dentro destas pastas? (impede tornar a pasta privada) */
  static async hasItemsFromOthers(folderIds: string[], userId: string): Promise<boolean> {
    if (folderIds.length === 0) return false
    const notMine = (createdBy: AnyPgColumn) => or(ne(createdBy, userId), sql`${createdBy} is null`)

    const [folder] = await db
      .select({ id: plannerFoldersTable.id })
      .from(plannerFoldersTable)
      .where(and(inArray(plannerFoldersTable.id, folderIds), notMine(plannerFoldersTable.createdBy)))
      .limit(1)
    if (folder) return true

    const [note] = await db
      .select({ id: plannerNotesTable.id })
      .from(plannerNotesTable)
      .where(and(inArray(plannerNotesTable.folderId, folderIds), notMine(plannerNotesTable.createdBy)))
      .limit(1)
    if (note) return true

    const [task] = await db
      .select({ id: plannerTasksTable.id })
      .from(plannerTasksTable)
      .where(and(inArray(plannerTasksTable.folderId, folderIds), notMine(plannerTasksTable.createdBy)))
      .limit(1)
    return !!task
  }

  /** Pasta que vira privada leva junto tudo o que há dentro dela. */
  static async makeContentsPrivate(folderIds: string[]) {
    if (folderIds.length === 0) return
    await db.transaction(async tx => {
      await tx
        .update(plannerFoldersTable)
        .set({ visibility: 'private' })
        .where(inArray(plannerFoldersTable.id, folderIds))
      await tx
        .update(plannerNotesTable)
        .set({ visibility: 'private' })
        .where(inArray(plannerNotesTable.folderId, folderIds))
      await tx
        .update(plannerTasksTable)
        .set({ visibility: 'private' })
        .where(inArray(plannerTasksTable.folderId, folderIds))
    })
  }

  /**
   * Apaga a pasta e, dentro dela, tudo o que a pessoa pode alterar. O que ela não pode (itens
   * privados de outras pessoas) não some: sobe para a raiz ou "Sem pasta" pelo `ON DELETE SET NULL`.
   * Devolve os arquivos de imagem a apagar depois.
   */
  static async deleteTree(context: PlannerContext, folder: PlannerFolder): Promise<string[]> {
    const folderIds = descendantIds(await PlannerFolderService.listStructure(folder.spaceId), folder.id)
    const subfolderIds = folderIds.filter(id => id !== folder.id)

    return db.transaction(async tx => {
      const notes = await tx
        .select({ id: plannerNotesTable.id })
        .from(plannerNotesTable)
        .where(and(inArray(plannerNotesTable.folderId, folderIds), editableBy(plannerNotesTable, context)))
      const noteIds = notes.map(note => note.id)

      const attachments =
        noteIds.length > 0
          ? await tx
              .select({ pathname: plannerAttachmentsTable.blobPathname })
              .from(plannerAttachmentsTable)
              .where(inArray(plannerAttachmentsTable.noteId, noteIds))
          : []

      if (noteIds.length > 0) {
        await tx.delete(plannerNotesTable).where(inArray(plannerNotesTable.id, noteIds))
      }
      await tx
        .delete(plannerTasksTable)
        .where(and(inArray(plannerTasksTable.folderId, folderIds), editableBy(plannerTasksTable, context)))
      if (subfolderIds.length > 0) {
        await tx
          .delete(plannerFoldersTable)
          .where(and(inArray(plannerFoldersTable.id, subfolderIds), editableBy(plannerFoldersTable, context)))
      }
      await tx.delete(plannerFoldersTable).where(eq(plannerFoldersTable.id, folder.id))

      return attachments.map(attachment => attachment.pathname)
    })
  }
}
