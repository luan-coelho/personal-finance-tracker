import { type NextRequest, NextResponse } from 'next/server'

import { cycleErrorResponse, isIsoDate } from '@/lib/cycle/cycle-api'
import { getChartContext } from '@/lib/cycle-access'

import { CycleObservationService } from '@/services/cycle-observation-service'

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ date: string }> }) {
  try {
    const context = await getChartContext()
    if (!context.ok) {
      return NextResponse.json({ error: context.error }, { status: context.status })
    }

    const { date } = await params
    if (!isIsoDate(date)) {
      return NextResponse.json({ error: 'Data deve estar no formato AAAA-MM-DD' }, { status: 400 })
    }

    const deleted = await CycleObservationService.deleteByDate(context.chart.id, date)
    if (!deleted) {
      return NextResponse.json({ error: 'Observação não encontrada' }, { status: 404 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    return cycleErrorResponse(error, 'Erro ao excluir a observação')
  }
}
