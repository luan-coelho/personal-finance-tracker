import { and, eq, or, type SQL } from 'drizzle-orm'
import type { AnyPgColumn } from 'drizzle-orm/pg-core'
import { NextResponse } from 'next/server'

import { db } from '@/app/db'
import type { MemberRole } from '@/app/db/schemas/space-member-schema'
import { spaceMembersTable } from '@/app/db/schemas/space-member-schema'
import { spacesTable } from '@/app/db/schemas/space-schema'

import { getCurrentSession } from '@/lib/auth'
import type { PlannerVisibility } from '@/lib/planner/planner-meta'

/**
 * Acesso ao Planner. Tudo pertence a um espaço; cada pasta, nota ou tarefa é:
 * - `private`: só quem criou vê e altera;
 * - `shared`: todos os membros do espaço veem; dono e editores alteram (visualizador só lê).
 * Item que a pessoa não pode ver responde 404, como se não existisse.
 */

export interface PlannerContext {
  userId: string
  spaceId: string
  role: MemberRole
}

export interface PlannerItem {
  spaceId: string
  visibility: PlannerVisibility
  createdBy: string | null
}

export type PlannerContextResult = { ok: true; context: PlannerContext } | { ok: false; response: NextResponse }

function fail(status: number, error: string): { ok: false; response: NextResponse } {
  return { ok: false, response: NextResponse.json({ error }, { status }) }
}

/** Papel de `userId` no espaço; `null` se não participa. */
export async function getSpaceRole(userId: string, spaceId: string): Promise<MemberRole | null> {
  const [space] = await db
    .select({ ownerId: spacesTable.ownerId })
    .from(spacesTable)
    .where(eq(spacesTable.id, spaceId))
    .limit(1)
  if (!space) return null
  if (space.ownerId === userId) return 'owner'

  const [membership] = await db
    .select({ role: spaceMembersTable.role })
    .from(spaceMembersTable)
    .where(and(eq(spaceMembersTable.spaceId, spaceId), eq(spaceMembersTable.userId, userId)))
    .limit(1)
  return membership?.role ?? null
}

/** Sessão + papel no espaço pedido (listas e criação recebem o `spaceId`). */
export async function getPlannerContext(spaceId: string | null | undefined): Promise<PlannerContextResult> {
  const session = await getCurrentSession()
  if (!session?.user?.id) return fail(401, 'Não autorizado')
  if (!spaceId) return fail(400, 'spaceId é obrigatório')

  const role = await getSpaceRole(session.user.id, spaceId)
  if (!role) return fail(403, 'Sem acesso a este espaço')

  return { ok: true, context: { userId: session.user.id, spaceId, role } }
}

export type PlannerItemResult<T> =
  | { ok: true; context: PlannerContext; item: T }
  | { ok: false; response: NextResponse }

/**
 * Sessão + papel no espaço do item (rotas por id). O espaço sai do próprio item, então não há como
 * pedir um item de outro espaço; quem não pode vê-lo recebe 404.
 */
export async function getPlannerItemContext<T extends PlannerItem>(
  item: T | null,
  notFoundMessage: string,
): Promise<PlannerItemResult<T>> {
  const session = await getCurrentSession()
  if (!session?.user?.id) return fail(401, 'Não autorizado')
  if (!item) return fail(404, notFoundMessage)

  const role = await getSpaceRole(session.user.id, item.spaceId)
  const context: PlannerContext | null = role ? { userId: session.user.id, spaceId: item.spaceId, role } : null
  if (!context || !canViewItem(context, item)) return fail(404, notFoundMessage)

  return { ok: true, context, item }
}

export function canViewItem(context: PlannerContext, item: PlannerItem) {
  if (item.spaceId !== context.spaceId) return false
  return item.visibility === 'shared' || item.createdBy === context.userId
}

export function canEditItem(context: PlannerContext, item: PlannerItem) {
  if (!canViewItem(context, item)) return false
  return item.visibility === 'private' ? item.createdBy === context.userId : context.role !== 'viewer'
}

/** Rotina compartilhada é só para ver: nem editores do espaço alteram a rotina de outra pessoa. */
export function canEditRoutine(context: PlannerContext, routine: PlannerItem) {
  return canViewItem(context, routine) && routine.createdBy === context.userId
}

/** Visualizador só cria itens privados (só dele); compartilhar exige ser dono ou editor. */
export function canCreateWithVisibility(context: PlannerContext, visibility: PlannerVisibility) {
  return visibility === 'private' || context.role !== 'viewer'
}

/** Acrescenta `canEdit` a cada item, para a tela saber o que mostrar como só leitura. */
export function withCanEdit<T extends PlannerItem>(
  context: PlannerContext,
  items: T[],
): Array<T & { canEdit: boolean }> {
  return items.map(item => ({ ...item, canEdit: canEditItem(context, item) }))
}

export function forbidden(message = 'Sem permissão para alterar este item') {
  return NextResponse.json({ error: message }, { status: 403 })
}

/** Condição SQL: itens do espaço do contexto que a pessoa pode ver. Use em toda listagem. */
export function visibleIn(
  table: { spaceId: AnyPgColumn; visibility: AnyPgColumn; createdBy: AnyPgColumn },
  context: PlannerContext,
): SQL {
  return and(
    eq(table.spaceId, context.spaceId),
    or(eq(table.visibility, 'shared'), eq(table.createdBy, context.userId)),
  ) as SQL
}
