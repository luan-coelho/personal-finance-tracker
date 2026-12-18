import { type NextRequest, NextResponse } from 'next/server'

import { todayIso } from '@/lib/planner/iso-date'
import { plannerErrorResponse } from '@/lib/planner/planner-api'
import { canEditItem, forbidden, getPlannerItemContext } from '@/lib/planner-access'

import { PlannerTaskService } from '@/services/planner-task-service'

const NOT_FOUND = 'Tarefa não encontrada'

type Params = { params: Promise<{ id: string }> }

/** Conclui a tarefa; se ela se repete, devolve também a próxima ocorrência criada. */
export async function POST(_request: NextRequest, { params }: Params) {
  try {
    const { id } = await params
    const access = await getPlannerItemContext(await PlannerTaskService.findById(id), NOT_FOUND)
    if (!access.ok) return access.response
    if (!canEditItem(access.context, access.item)) return forbidden()

    const result = await PlannerTaskService.complete(access.item, access.context.userId, todayIso())
    return NextResponse.json({
      task: { ...result.task, canEdit: true },
      next: result.next ? { ...result.next, canEdit: canEditItem(access.context, result.next) } : null,
    })
  } catch (error) {
    return plannerErrorResponse(error, 'Erro ao concluir a tarefa')
  }
}

/** Reabre a tarefa (e desfaz a próxima ocorrência, se ninguém mexeu nela). */
export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
    const { id } = await params
    const access = await getPlannerItemContext(await PlannerTaskService.findById(id), NOT_FOUND)
    if (!access.ok) return access.response
    if (!canEditItem(access.context, access.item)) return forbidden()

    const result = await PlannerTaskService.uncomplete(access.item, access.context.userId)
    return NextResponse.json({ task: { ...result.task, canEdit: true }, removedNextId: result.removedNextId })
  } catch (error) {
    return plannerErrorResponse(error, 'Erro ao reabrir a tarefa')
  }
}
