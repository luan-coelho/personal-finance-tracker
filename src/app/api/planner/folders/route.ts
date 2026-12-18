import { type NextRequest, NextResponse } from 'next/server'

import { createPlannerFolderSchema } from '@/app/db/schemas/planner-folder-schema'

import { resolvePlacement } from '@/lib/planner/placement'
import { plannerErrorResponse } from '@/lib/planner/planner-api'
import { getPlannerContext, withCanEdit } from '@/lib/planner-access'

import { PlannerFolderService } from '@/services/planner-folder-service'

/** Pastas do espaço que a pessoa pode ver, numa lista plana (a árvore é montada na tela). */
export async function GET(request: NextRequest) {
  try {
    const access = await getPlannerContext(request.nextUrl.searchParams.get('spaceId'))
    if (!access.ok) return access.response

    const folders = await PlannerFolderService.listVisible(access.context)
    return NextResponse.json(withCanEdit(access.context, folders))
  } catch (error) {
    return plannerErrorResponse(error, 'Erro ao buscar as pastas')
  }
}

export async function POST(request: NextRequest) {
  try {
    const data = createPlannerFolderSchema.parse(await request.json())
    const access = await getPlannerContext(data.spaceId)
    if (!access.ok) return access.response

    const placement = await resolvePlacement(access.context, {
      folderId: data.parentId ?? null,
      visibility: data.visibility,
    })
    if (!placement.ok) return placement.response

    const folder = await PlannerFolderService.create(access.context, {
      name: data.name,
      parentId: placement.folderId,
      visibility: placement.visibility,
    })
    return NextResponse.json({ ...folder, canEdit: true }, { status: 201 })
  } catch (error) {
    return plannerErrorResponse(error, 'Erro ao criar a pasta')
  }
}
