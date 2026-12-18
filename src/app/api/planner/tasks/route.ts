import { type NextRequest, NextResponse } from 'next/server'

import { createPlannerTaskSchema } from '@/app/db/schemas/planner-task-schema'

import { isIsoDate, todayIso } from '@/lib/planner/iso-date'
import { resolvePlacement } from '@/lib/planner/placement'
import { plannerErrorResponse } from '@/lib/planner/planner-api'
import { resolveTaskDates } from '@/lib/planner/task-input'
import { getPlannerContext, withCanEdit } from '@/lib/planner-access'

import { PlannerTaskService } from '@/services/planner-task-service'

/**
 * Tarefas do espaço:
 * - `date=AAAA-MM-DD`: as do dia (e as atrasadas, se for hoje);
 * - `view=open`: todas as abertas (Próximos e Algum dia);
 * - `folderId=<id>` ou `folderId=none`: as de uma pasta, com as concluídas recentes.
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const access = await getPlannerContext(searchParams.get('spaceId'))
    if (!access.ok) return access.response

    const today = todayIso()
    const date = searchParams.get('date')
    const folderId = searchParams.get('folderId')

    let tasks: Awaited<ReturnType<typeof PlannerTaskService.listOpen>>
    if (date) {
      if (!isIsoDate(date)) {
        return NextResponse.json({ error: 'Data deve estar no formato AAAA-MM-DD' }, { status: 400 })
      }
      tasks = await PlannerTaskService.listForDay(access.context, date, today)
    } else if (searchParams.get('view') === 'open') {
      tasks = await PlannerTaskService.listOpen(access.context)
    } else if (folderId) {
      tasks = await PlannerTaskService.listByFolder(access.context, folderId === 'none' ? null : folderId, today)
    } else {
      return NextResponse.json({ error: 'Informe date, view=open ou folderId' }, { status: 400 })
    }

    return NextResponse.json(withCanEdit(access.context, tasks))
  } catch (error) {
    return plannerErrorResponse(error, 'Erro ao buscar as tarefas')
  }
}

export async function POST(request: NextRequest) {
  try {
    const data = createPlannerTaskSchema.parse(await request.json())
    const access = await getPlannerContext(data.spaceId)
    if (!access.ok) return access.response

    const placement = await resolvePlacement(access.context, {
      folderId: data.folderId ?? null,
      visibility: data.visibility,
    })
    if (!placement.ok) return placement.response

    const dates = resolveTaskDates(data)
    if (!dates.ok) return dates.response

    const task = await PlannerTaskService.create(access.context, {
      title: data.title,
      notes: data.notes || null,
      folderId: placement.folderId,
      visibility: placement.visibility,
      doDate: dates.doDate,
      dueDate: dates.dueDate,
      recurrence: dates.recurrence,
    })
    return NextResponse.json({ ...task, canEdit: true }, { status: 201 })
  } catch (error) {
    return plannerErrorResponse(error, 'Erro ao criar a tarefa')
  }
}
