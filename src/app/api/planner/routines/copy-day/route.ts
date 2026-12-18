import { type NextRequest, NextResponse } from 'next/server'

import { copyPlannerRoutineDaySchema } from '@/app/db/schemas/planner-routine-schema'

import { plannerErrorResponse } from '@/lib/planner/planner-api'
import { getPlannerContext } from '@/lib/planner-access'

import { PlannerRoutineService } from '@/services/planner-routine-service'

/** Copia um dia da própria rotina para outros, que ficam iguais a ele. */
export async function POST(request: NextRequest) {
  try {
    const { spaceId, from, to } = copyPlannerRoutineDaySchema.parse(await request.json())
    const access = await getPlannerContext(spaceId)
    if (!access.ok) return access.response

    await PlannerRoutineService.copyDay(access.context, from, to)
    return NextResponse.json({ success: true })
  } catch (error) {
    return plannerErrorResponse(error, 'Erro ao copiar o dia')
  }
}
