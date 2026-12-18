import { NextResponse } from 'next/server'

import type { PlannerFolder } from '@/app/db/schemas/planner-folder-schema'

import type { PlannerVisibility } from '@/lib/planner/planner-meta'
import { canCreateWithVisibility, canViewItem, type PlannerContext, type PlannerItem } from '@/lib/planner-access'

import { PlannerFolderService } from '@/services/planner-folder-service'

export type PlacementResult =
  | { ok: true; folderId: string | null; folder: PlannerFolder | null; visibility: PlannerVisibility }
  | { ok: false; response: NextResponse }

function fail(status: number, error: string): { ok: false; response: NextResponse } {
  return { ok: false, response: NextResponse.json({ error }, { status }) }
}

/**
 * Pasta e visibilidade finais de uma nota, tarefa ou subpasta:
 * - dentro de pasta privada tudo é privado (e só quem criou o item pode levá-lo para lá);
 * - item novo herda a visibilidade da pasta; sem pasta, nasce privado;
 * - só quem criou o item muda a visibilidade dele (outra pessoa o faria sumir da própria tela);
 * - compartilhar exige ser dono ou editor do espaço.
 */
export async function resolvePlacement(
  context: PlannerContext,
  input: { folderId: string | null; visibility?: PlannerVisibility },
  current?: PlannerItem,
): Promise<PlacementResult> {
  let folder: PlannerFolder | null = null
  if (input.folderId) {
    folder = await PlannerFolderService.findById(input.folderId)
    if (!folder || !canViewItem(context, folder)) return fail(404, 'Pasta não encontrada')
  }

  const isOwner = !current || current.createdBy === context.userId
  if (current && input.visibility && input.visibility !== current.visibility && !isOwner) {
    return fail(403, 'Só quem criou pode mudar a visibilidade')
  }

  let visibility: PlannerVisibility = input.visibility ?? current?.visibility ?? folder?.visibility ?? 'private'
  if (folder?.visibility === 'private') {
    if (!isOwner) return fail(403, 'Só quem criou o item pode levá-lo para uma pasta privada')
    visibility = 'private'
  }

  const becomesShared = visibility === 'shared' && current?.visibility !== 'shared'
  if (becomesShared && !canCreateWithVisibility(context, visibility)) {
    return fail(403, 'Visualizadores do espaço só criam itens privados')
  }

  return { ok: true, folderId: folder?.id ?? null, folder, visibility }
}
