import { type NextRequest, NextResponse } from 'next/server'

import { upsertCycleObservationSchema } from '@/app/db/schemas/cycle-observation-schema'

import { cycleErrorResponse, isIsoDate, todayInBrazil } from '@/lib/cycle/cycle-api'
import { getChartContext } from '@/lib/cycle-access'

import { CycleObservationService } from '@/services/cycle-observation-service'

/** Observações do gráfico, opcionalmente entre `from` e `to` (`YYYY-MM-DD`, inclusivos). */
export async function GET(request: NextRequest) {
  try {
    const context = await getChartContext()
    if (!context.ok) {
      return NextResponse.json({ error: context.error }, { status: context.status })
    }

    const { searchParams } = new URL(request.url)
    const from = searchParams.get('from')
    const to = searchParams.get('to')
    if ((from && !isIsoDate(from)) || (to && !isIsoDate(to))) {
      return NextResponse.json({ error: 'Datas devem estar no formato AAAA-MM-DD' }, { status: 400 })
    }

    const observations = await CycleObservationService.listByChart(context.chart.id, {
      from: from || undefined,
      to: to || undefined,
    })
    return NextResponse.json(observations)
  } catch (error) {
    return cycleErrorResponse(error, 'Erro ao buscar as observações')
  }
}

/** Grava a observação do dia (cria ou substitui). Só dias já vividos: nada é anotado por antecipação. */
export async function PUT(request: NextRequest) {
  try {
    const context = await getChartContext()
    if (!context.ok) {
      return NextResponse.json({ error: context.error }, { status: context.status })
    }

    const data = upsertCycleObservationSchema.parse(await request.json())
    if (data.date > todayInBrazil()) {
      return NextResponse.json({ error: 'Não é possível anotar um dia que ainda não chegou' }, { status: 400 })
    }

    const observation = await CycleObservationService.upsert(context.chart.id, context.userId, data)
    return NextResponse.json(observation)
  } catch (error) {
    return cycleErrorResponse(error, 'Erro ao salvar a observação')
  }
}
