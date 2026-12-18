import { type NextRequest, NextResponse } from 'next/server'

import { updatePlannerNoteSchema } from '@/app/db/schemas/planner-note-schema'

import { deleteAttachments } from '@/lib/planner/attachment-storage'
import { resolvePlacement } from '@/lib/planner/placement'
import { plannerErrorResponse, referencedAttachmentIds } from '@/lib/planner/planner-api'
import { canEditItem, forbidden, getPlannerItemContext } from '@/lib/planner-access'

import { PlannerAttachmentService } from '@/services/planner-attachment-service'
import { PlannerNoteService } from '@/services/planner-note-service'

const NOT_FOUND = 'Nota não encontrada'

type Params = { params: Promise<{ id: string }> }

/** Nota completa (com o documento do editor). */
export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const { id } = await params
    const access = await getPlannerItemContext(await PlannerNoteService.findById(id), NOT_FOUND)
    if (!access.ok) return access.response

    return NextResponse.json({ ...access.item, canEdit: canEditItem(access.context, access.item) })
  } catch (error) {
    return plannerErrorResponse(error, 'Erro ao buscar a nota')
  }
}

/** Salvamento automático do editor e mudanças de pasta, data, fixação e visibilidade. */
export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params
    const access = await getPlannerItemContext(await PlannerNoteService.findById(id), NOT_FOUND)
    if (!access.ok) return access.response
    const note = access.item
    if (!canEditItem(access.context, note)) return forbidden()

    const data = updatePlannerNoteSchema.parse(await request.json())

    const movesOrShares = data.folderId !== undefined || data.visibility !== undefined
    const placement = movesOrShares
      ? await resolvePlacement(
          access.context,
          { folderId: data.folderId !== undefined ? data.folderId : note.folderId, visibility: data.visibility },
          note,
        )
      : null
    if (placement && !placement.ok) return placement.response

    const updated = await PlannerNoteService.update(note.id, access.context.userId, {
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.content !== undefined ? { content: data.content } : {}),
      ...(data.contentText !== undefined ? { contentText: data.contentText.trim() } : {}),
      ...(data.date !== undefined ? { date: data.date } : {}),
      ...(data.pinned !== undefined ? { pinned: data.pinned } : {}),
      ...(placement?.ok ? { folderId: placement.folderId, visibility: placement.visibility } : {}),
    })

    if (data.content !== undefined) {
      await PlannerAttachmentService.deleteOrphans(note.id, referencedAttachmentIds(data.content))
    }

    return NextResponse.json({ ...updated, canEdit: true })
  } catch (error) {
    return plannerErrorResponse(error, 'Erro ao salvar a nota')
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
    const { id } = await params
    const access = await getPlannerItemContext(await PlannerNoteService.findById(id), NOT_FOUND)
    if (!access.ok) return access.response
    if (!canEditItem(access.context, access.item)) return forbidden()

    const pathnames = await PlannerAttachmentService.listPathnamesByNote(access.item.id)
    await PlannerNoteService.delete(access.item.id)
    await deleteAttachments(pathnames)
    return NextResponse.json({ success: true })
  } catch (error) {
    return plannerErrorResponse(error, 'Erro ao excluir a nota')
  }
}
