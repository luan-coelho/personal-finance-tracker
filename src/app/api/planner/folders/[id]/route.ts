import { type NextRequest, NextResponse } from 'next/server'

import { updatePlannerFolderSchema } from '@/app/db/schemas/planner-folder-schema'

import { deleteAttachments } from '@/lib/planner/attachment-storage'
import { resolvePlacement } from '@/lib/planner/placement'
import { plannerErrorResponse } from '@/lib/planner/planner-api'
import { canEditItem, forbidden, getPlannerItemContext } from '@/lib/planner-access'

import { descendantIds, PlannerFolderService } from '@/services/planner-folder-service'

const NOT_FOUND = 'Pasta não encontrada'

type Params = { params: Promise<{ id: string }> }

/** Renomeia, move para outra pasta ou muda a visibilidade. */
export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params
    const access = await getPlannerItemContext(await PlannerFolderService.findById(id), NOT_FOUND)
    if (!access.ok) return access.response
    const folder = access.item
    if (!canEditItem(access.context, folder)) return forbidden()

    const data = updatePlannerFolderSchema.parse(await request.json())
    const parentId = data.parentId !== undefined ? data.parentId : folder.parentId
    const structure = await PlannerFolderService.listStructure(folder.spaceId)
    const subtree = descendantIds(structure, folder.id)

    if (parentId && subtree.includes(parentId)) {
      return NextResponse.json({ error: 'Uma pasta não pode ficar dentro dela mesma' }, { status: 400 })
    }

    const placement = await resolvePlacement(
      access.context,
      { folderId: parentId, visibility: data.visibility },
      folder,
    )
    if (!placement.ok) return placement.response

    const becomesPrivate = placement.visibility === 'private' && folder.visibility === 'shared'
    if (becomesPrivate && (await PlannerFolderService.hasItemsFromOthers(subtree, access.context.userId))) {
      return NextResponse.json(
        { error: 'A pasta tem itens de outras pessoas, então não pode ficar privada' },
        { status: 409 },
      )
    }

    const updated = await PlannerFolderService.update(folder.id, access.context.userId, {
      ...(data.name !== undefined ? { name: data.name } : {}),
      parentId: placement.folderId,
      visibility: placement.visibility,
    })
    if (placement.visibility === 'private') {
      await PlannerFolderService.makeContentsPrivate(subtree)
    }

    return NextResponse.json({ ...updated, canEdit: true })
  } catch (error) {
    return plannerErrorResponse(error, 'Erro ao atualizar a pasta')
  }
}

/** Apaga a pasta com o que a pessoa pode apagar dentro dela; o resto sobe de nível. */
export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
    const { id } = await params
    const access = await getPlannerItemContext(await PlannerFolderService.findById(id), NOT_FOUND)
    if (!access.ok) return access.response
    const folder = access.item
    if (!canEditItem(access.context, folder)) return forbidden()

    const pathnames = await PlannerFolderService.deleteTree(access.context, folder)
    await deleteAttachments(pathnames)
    return NextResponse.json({ success: true })
  } catch (error) {
    return plannerErrorResponse(error, 'Erro ao excluir a pasta')
  }
}
