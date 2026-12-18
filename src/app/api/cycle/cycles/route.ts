import { type NextRequest, NextResponse } from 'next/server'

import { createCycleSchema } from '@/app/db/schemas/cycle-schema'

import { cycleErrorResponse, todayInBrazil } from '@/lib/cycle/cycle-api'
import { getChartContext } from '@/lib/cycle-access'

import { CycleService } from '@/services/cycle-service'

const DUPLICATE_CYCLE = 'Já existe um ciclo começando nesta data'

/** Ciclos do gráfico, do mais recente ao mais antigo, cada um com o dia 1 do seguinte. */
export async function GET() {
  try {
    const context = await getChartContext()
    if (!context.ok) {
      return NextResponse.json({ error: context.error }, { status: context.status })
    }

    return NextResponse.json(await CycleService.listByChart(context.chart.id))
  } catch (error) {
    return cycleErrorResponse(error, 'Erro ao buscar os ciclos')
  }
}

/** Abre um ciclo no primeiro dia da menstruação. O PBI e a intenção vêm do gráfico e do ciclo anterior. */
export async function POST(request: NextRequest) {
  try {
    const context = await getChartContext()
    if (!context.ok) {
      return NextResponse.json({ error: context.error }, { status: context.status })
    }

    const { chart } = context
    const data = createCycleSchema.parse(await request.json())

    if (data.startDate > todayInBrazil()) {
      return NextResponse.json({ error: 'O ciclo não pode começar no futuro' }, { status: 400 })
    }
    if (await CycleService.findByStartDate(chart.id, data.startDate)) {
      return NextResponse.json({ error: DUPLICATE_CYCLE }, { status: 409 })
    }

    const previous = await CycleService.findContaining(chart.id, data.startDate)
    const cycle = await CycleService.create({
      chartId: chart.id,
      startDate: data.startDate,
      bipType: data.bipType ?? chart.bipType,
      bipDescription: data.bipDescription !== undefined ? data.bipDescription || null : chart.bipDescription,
      intention: data.intention ?? previous?.intention ?? 'avoid',
      notes: data.notes || null,
    })

    const nextStartDate = await CycleService.findNextStartDate(chart.id, cycle.startDate)
    return NextResponse.json({ ...cycle, nextStartDate }, { status: 201 })
  } catch (error) {
    return cycleErrorResponse(error, 'Erro ao criar o ciclo', DUPLICATE_CYCLE)
  }
}
