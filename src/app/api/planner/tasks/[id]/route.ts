import { type NextRequest, NextResponse } from 'next/server'

import { updatePlannerTaskSchema } from '@/app/db/schemas/planner-task-schema'

import { resolvePlacement } from '@/lib/planner/placement'
import { plannerErrorResponse } from '@/lib/planner/planner-api'
import { resolveTaskDates } from '@/lib/planner/task-input'
import { canEditItem, forbidden, getPlannerItemContext } from '@/lib/planner-access'

import { PlannerTaskService } from '@/services/planner-task-service'

const NOT_FOUND = 'Tarefa não encontrada'

type Params = { params: Promise<{ id: string }> }

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params
    const access = await getPlannerItemContext(await PlannerTaskService.findById(id), NOT_FOUND)
    if (!access.ok) return access.response
    const task = access.item
    if (!canEditItem(access.context, task)) return forbidden()

    const data = updatePlannerTaskSchema.parse(await request.json())

    const movesOrShares = data.folderId !== undefined || data.visibility !== undefined
    const placement = movesOrShares
      ? await resolvePlacement(
          access.context,
          { folderId: data.folderId !== undefined ? data.folderId : task.folderId, visibility: data.visibility },
          task,
        )
      : null
    if (placement && !placement.ok) return placement.response

    const dates = resolveTaskDates(data, task)
    if (!dates.ok) return dates.response

    const updated = await PlannerTaskService.update(task.id, access.context.userId, {
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.notes !== undefined ? { notes: data.notes || null } : {}),
      ...(data.position !== undefined ? { position: data.position } : {}),
      ...(placement?.ok ? { folderId: placement.folderId, visibility: placement.visibility } : {}),
      doDate: dates.doDate,
      dueDate: dates.dueDate,
      recurrence: dates.recurrence,
    })
    return NextResponse.json({ ...updated, canEdit: true })
  } catch (error) {
    return plannerErrorResponse(error, 'Erro ao atualizar a tarefa')
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
    const { id } = await params
    const access = await getPlannerItemContext(await PlannerTaskService.findById(id), NOT_FOUND)
    if (!access.ok) return access.response
    if (!canEditItem(access.context, access.item)) return forbidden()

    await PlannerTaskService.delete(access.item.id)
    return NextResponse.json({ success: true })
  } catch (error) {
    return plannerErrorResponse(error, 'Erro ao excluir a tarefa')
  }
}
