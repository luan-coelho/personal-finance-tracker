import { type NextRequest, NextResponse } from 'next/server'

import { createPlannerRoutineItemSchema } from '@/app/db/schemas/planner-routine-schema'

import { plannerErrorResponse } from '@/lib/planner/planner-api'
import { getPlannerContext } from '@/lib/planner-access'

import { PlannerRoutineService } from '@/services/planner-routine-service'

/** Cria um item na própria rotina (que nasce aqui, se ainda não existir). */
export async function POST(request: NextRequest) {
  try {
    const { spaceId, notes, ...data } = createPlannerRoutineItemSchema.parse(await request.json())
    const access = await getPlannerContext(spaceId)
    if (!access.ok) return access.response

    const item = await PlannerRoutineService.createItem(access.context, { ...data, notes: notes || null })
    return NextResponse.json(item, { status: 201 })
  } catch (error) {
    return plannerErrorResponse(error, 'Erro ao criar o item da rotina')
  }
}
