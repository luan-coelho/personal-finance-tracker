import { type NextRequest, NextResponse } from 'next/server'

import type { Cycle } from '@/app/db/schemas/cycle-schema'
import { updateCycleSchema } from '@/app/db/schemas/cycle-schema'

import { cycleErrorResponse, todayInBrazil } from '@/lib/cycle/cycle-api'
import { canAccessChart, getChartContext } from '@/lib/cycle-access'

import { CycleService } from '@/services/cycle-service'

const DUPLICATE_CYCLE = 'Já existe um ciclo começando nesta data'

type CycleLookup = { ok: true; cycle: Cycle; userId: string } | { ok: false; response: NextResponse }

async function findAccessibleCycle(id: string): Promise<CycleLookup> {
  const context = await getChartContext()
  if (!context.ok) {
    return { ok: false, response: NextResponse.json({ error: context.error }, { status: context.status }) }
  }

  const cycle = await CycleService.findById(id)
  if (!cycle) {
    return { ok: false, response: NextResponse.json({ error: 'Ciclo não encontrado' }, { status: 404 }) }
  }
  if (!(await canAccessChart(context.userId, cycle.chartId))) {
    return { ok: false, response: NextResponse.json({ error: 'Acesso negado ao ciclo' }, { status: 403 }) }
  }

  return { ok: true, cycle, userId: context.userId }
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const lookup = await findAccessibleCycle(id)
    if (!lookup.ok) return lookup.response

    const nextStartDate = await CycleService.findNextStartDate(lookup.cycle.chartId, lookup.cycle.startDate)
    return NextResponse.json({ ...lookup.cycle, nextStartDate })
  } catch (error) {
    return cycleErrorResponse(error, 'Erro ao buscar o ciclo')
  }
}

/** Confirma ou remove o Ápice, muda intenção, PBI, notas ou o dia 1 do ciclo. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const lookup = await findAccessibleCycle(id)
    if (!lookup.ok) return lookup.response

    const { cycle } = lookup
    const data = updateCycleSchema.parse(await request.json())
    const today = todayInBrazil()
    const startDate = data.startDate ?? cycle.startDate

    if (startDate !== cycle.startDate) {
      if (startDate > today) {
        return NextResponse.json({ error: 'O ciclo não pode começar no futuro' }, { status: 400 })
      }
      if (await CycleService.findByStartDate(cycle.chartId, startDate)) {
        return NextResponse.json({ error: DUPLICATE_CYCLE }, { status: 409 })
      }
    }

    const peakDate = data.peakDate !== undefined ? data.peakDate : cycle.peakDate
    if (peakDate) {
      // O Ápice só se reconhece depois de vivido: nunca no futuro nem fora do ciclo.
      const nextStartDate = await CycleService.findNextStartDate(cycle.chartId, startDate)
      if (peakDate < startDate || (nextStartDate && peakDate >= nextStartDate) || peakDate > today) {
        return NextResponse.json({ error: 'O Ápice precisa ser um dia já vivido deste ciclo' }, { status: 400 })
      }
    }

    const updated = await CycleService.update(cycle.id, {
      startDate,
      peakDate,
      ...(data.intention ? { intention: data.intention } : {}),
      ...(data.bipType ? { bipType: data.bipType } : {}),
      ...(data.bipDescription !== undefined ? { bipDescription: data.bipDescription || null } : {}),
      ...(data.notes !== undefined ? { notes: data.notes || null } : {}),
    })
    if (!updated) {
      return NextResponse.json({ error: 'Ciclo não encontrado' }, { status: 404 })
    }

    const nextStartDate = await CycleService.findNextStartDate(updated.chartId, updated.startDate)
    return NextResponse.json({ ...updated, nextStartDate })
  } catch (error) {
    return cycleErrorResponse(error, 'Erro ao atualizar o ciclo', DUPLICATE_CYCLE)
  }
}

/** Remove o ciclo. As observações ficam: pertencem ao gráfico e passam ao ciclo anterior. */
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const lookup = await findAccessibleCycle(id)
    if (!lookup.ok) return lookup.response

    await CycleService.delete(lookup.cycle.id)
    return NextResponse.json({ success: true })
  } catch (error) {
    return cycleErrorResponse(error, 'Erro ao excluir o ciclo')
  }
}
