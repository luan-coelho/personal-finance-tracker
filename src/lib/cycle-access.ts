import type { CycleChart } from '@/app/db/schemas/cycle-chart-schema'

import { getCurrentSession } from '@/lib/auth'

import { CycleChartService } from '@/services/cycle-chart-service'

/**
 * Acesso ao gráfico do módulo Ciclo. Dado de saúde é dado sensível (LGPD, art. 11): só a dona e o
 * parceiro do gráfico leem ou alteram qualquer coisa dele.
 */

/** Verifica se o usuário é a dona ou o parceiro do gráfico. */
export async function canAccessChart(userId: string, chartId: string): Promise<boolean> {
  const chart = await CycleChartService.findById(chartId)
  if (!chart) return false
  return chart.ownerId === userId || chart.partnerId === userId
}

export type ChartContextResult =
  | { ok: true; userId: string; chart: CycleChart }
  | { ok: false; status: 401 | 404; error: string }

/**
 * Sessão e gráfico de quem fez a requisição. As rotas do Ciclo não recebem `chartId`: cada pessoa
 * participa de no máximo um gráfico, então ele sai da sessão e não há como pedir o de outra pessoa.
 */
export async function getChartContext(): Promise<ChartContextResult> {
  const session = await getCurrentSession()
  if (!session?.user?.id) {
    return { ok: false, status: 401, error: 'Não autorizado' }
  }

  const chart = await CycleChartService.findForUser(session.user.id)
  if (!chart) {
    return { ok: false, status: 404, error: 'Gráfico do ciclo não encontrado' }
  }

  return { ok: true, userId: session.user.id, chart }
}
