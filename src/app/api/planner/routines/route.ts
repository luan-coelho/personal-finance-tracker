import { type NextRequest, NextResponse } from 'next/server'

import { updatePlannerRoutineSchema } from '@/app/db/schemas/planner-routine-schema'

import { plannerErrorResponse } from '@/lib/planner/planner-api'
import { canCreateWithVisibility, forbidden, getPlannerContext } from '@/lib/planner-access'

import { PlannerRoutineService } from '@/services/planner-routine-service'

/** Rotinas do espaço que a pessoa pode ver, com os itens: a própria primeiro, depois as compartilhadas. */
export async function GET(request: NextRequest) {
  try {
    const access = await getPlannerContext(request.nextUrl.searchParams.get('spaceId'))
    if (!access.ok) return access.response

    return NextResponse.json(await PlannerRoutineService.list(access.context))
  } catch (error) {
    return plannerErrorResponse(error, 'Erro ao buscar a rotina')
  }
}

/** Muda quem pode ver a própria rotina. */
export async function PATCH(request: NextRequest) {
  try {
    const data = updatePlannerRoutineSchema.parse(await request.json())
    const access = await getPlannerContext(data.spaceId)
    if (!access.ok) return access.response
    if (!canCreateWithVisibility(access.context, data.visibility)) {
      return forbidden('Visualizadores do espaço só têm rotina privada')
    }

    return NextResponse.json(await PlannerRoutineService.setVisibility(access.context, data.visibility))
  } catch (error) {
    return plannerErrorResponse(error, 'Erro ao atualizar a rotina')
  }
}
