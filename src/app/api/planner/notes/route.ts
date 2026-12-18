import { type NextRequest, NextResponse } from 'next/server'

import { createPlannerNoteSchema } from '@/app/db/schemas/planner-note-schema'

import { isIsoDate } from '@/lib/planner/iso-date'
import { resolvePlacement } from '@/lib/planner/placement'
import { plannerErrorResponse } from '@/lib/planner/planner-api'
import { getPlannerContext, withCanEdit } from '@/lib/planner-access'

import { PlannerNoteService } from '@/services/planner-note-service'

/**
 * Notas do espaço, sem o documento: por dia (`date=AAAA-MM-DD`) ou por pasta
 * (`folderId=<id>`; `folderId=none` para "Sem pasta").
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const access = await getPlannerContext(searchParams.get('spaceId'))
    if (!access.ok) return access.response

    const date = searchParams.get('date')
    const folderId = searchParams.get('folderId')

    if (date) {
      if (!isIsoDate(date)) {
        return NextResponse.json({ error: 'Data deve estar no formato AAAA-MM-DD' }, { status: 400 })
      }
      return NextResponse.json(withCanEdit(access.context, await PlannerNoteService.listByDate(access.context, date)))
    }

    if (folderId) {
      const notes = await PlannerNoteService.listByFolder(access.context, folderId === 'none' ? null : folderId)
      return NextResponse.json(withCanEdit(access.context, notes))
    }

    return NextResponse.json({ error: 'Informe date ou folderId' }, { status: 400 })
  } catch (error) {
    return plannerErrorResponse(error, 'Erro ao buscar as notas')
  }
}

export async function POST(request: NextRequest) {
  try {
    const data = createPlannerNoteSchema.parse(await request.json())
    const access = await getPlannerContext(data.spaceId)
    if (!access.ok) return access.response

    const placement = await resolvePlacement(access.context, {
      folderId: data.folderId ?? null,
      visibility: data.visibility,
    })
    if (!placement.ok) return placement.response

    const note = await PlannerNoteService.create(access.context, {
      folderId: placement.folderId,
      title: data.title ?? '',
      date: data.date ?? null,
      visibility: placement.visibility,
    })
    return NextResponse.json({ ...note, canEdit: true }, { status: 201 })
  } catch (error) {
    return plannerErrorResponse(error, 'Erro ao criar a nota')
  }
}
