import { type NextRequest, NextResponse } from 'next/server'

import { plannerErrorResponse } from '@/lib/planner/planner-api'
import { getPlannerContext, withCanEdit } from '@/lib/planner-access'

import { PlannerNoteService } from '@/services/planner-note-service'
import { PlannerTaskService } from '@/services/planner-task-service'

const MIN_QUERY = 2

/** Busca em notas (título e texto) e tarefas (título e notas) do espaço, sem acento. */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const access = await getPlannerContext(searchParams.get('spaceId'))
    if (!access.ok) return access.response

    const query = (searchParams.get('q') ?? '').trim().slice(0, 100)
    if (query.length < MIN_QUERY) {
      return NextResponse.json({ notes: [], tasks: [] })
    }

    const [notes, tasks] = await Promise.all([
      PlannerNoteService.search(access.context, query),
      PlannerTaskService.search(access.context, query),
    ])
    return NextResponse.json({ notes: withCanEdit(access.context, notes), tasks: withCanEdit(access.context, tasks) })
  } catch (error) {
    return plannerErrorResponse(error, 'Erro ao buscar')
  }
}
