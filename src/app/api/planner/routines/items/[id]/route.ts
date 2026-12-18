import { type NextRequest, NextResponse } from 'next/server'

import { updatePlannerRoutineItemSchema } from '@/app/db/schemas/planner-routine-schema'

import { plannerErrorResponse } from '@/lib/planner/planner-api'
import { canEditRoutine, forbidden, getPlannerItemContext } from '@/lib/planner-access'

import { PlannerRoutineService } from '@/services/planner-routine-service'

const NOT_FOUND = 'Item da rotina não encontrado'
const FORBIDDEN = 'Só quem criou a rotina pode alterá-la'

type Params = { params: Promise<{ id: string }> }

function wrongWeekday() {
  return NextResponse.json({ error: 'Este item não faz parte da rotina desse dia' }, { status: 400 })
}

/** Altera o item em todos os dias dele ou, com `onlyWeekday`, só em um. */
export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params
    const access = await getPlannerItemContext(await PlannerRoutineService.findItem(id), NOT_FOUND)
    if (!access.ok) return access.response
    if (!canEditRoutine(access.context, access.item)) return forbidden(FORBIDDEN)

    const { onlyWeekday, weekdays, notes, ...data } = updatePlannerRoutineItemSchema.parse(await request.json())
    const values = { ...data, notes: notes || null }

    if (onlyWeekday === undefined) {
      return NextResponse.json(await PlannerRoutineService.updateItem(id, { ...values, weekdays }))
    }
    if (!access.item.weekdays.includes(onlyWeekday)) return wrongWeekday()
    return NextResponse.json(await PlannerRoutineService.updateItemOnWeekday(access.item, onlyWeekday, values))
  } catch (error) {
    return plannerErrorResponse(error, 'Erro ao atualizar o item da rotina')
  }
}

/** Exclui o item de todos os dias ou, com `?onlyWeekday=0..6`, só de um. */
export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const { id } = await params
    const access = await getPlannerItemContext(await PlannerRoutineService.findItem(id), NOT_FOUND)
    if (!access.ok) return access.response
    if (!canEditRoutine(access.context, access.item)) return forbidden(FORBIDDEN)

    const onlyWeekday = request.nextUrl.searchParams.get('onlyWeekday')
    if (onlyWeekday === null) {
      await PlannerRoutineService.deleteItem(id)
    } else {
      // `Number('')` é 0 (domingo): só aceita um dígito de verdade.
      const weekday = /^[0-6]$/.test(onlyWeekday) ? Number(onlyWeekday) : -1
      if (!access.item.weekdays.includes(weekday)) return wrongWeekday()
      await PlannerRoutineService.deleteItemOnWeekday(access.item, weekday)
    }
    return NextResponse.json({ success: true })
  } catch (error) {
    return plannerErrorResponse(error, 'Erro ao excluir o item da rotina')
  }
}
