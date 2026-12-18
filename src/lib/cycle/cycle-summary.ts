import type { CycleInput, CycleObservationInput, IsoDate } from '@/lib/cycle/rules'
import { evaluateCycle } from '@/lib/cycle/rules'

export interface CycleSummary {
  /** Dias do ciclo (até hoje, se ainda em andamento). */
  length: number
  isCurrent: boolean
  /** Dia do ciclo do Ápice confirmado e válido, ou nulo. */
  peakCycleDay: number | null
  /** Dias antes do Ápice (do dia 1 até a véspera). */
  prePeakDays: number | null
  /** Dias depois do Ápice até o fim do ciclo. Só em ciclo encerrado. */
  postPeakDays: number | null
  missingDays: number
  /** Dias com algum fator anotado (sono, estresse...). */
  daysWithFactors: number
}

interface ObservationWithFactors extends CycleObservationInput {
  factors?: string[] | null
}

/**
 * Números descritivos de um ciclo, para o histórico. Nada aqui serve para prever o próximo ciclo:
 * cada ciclo é avaliado só pelas próprias observações.
 */
export function summarizeCycle(
  cycle: CycleInput,
  observations: ObservationWithFactors[],
  today: IsoDate,
): CycleSummary {
  const evaluation = evaluateCycle({ cycle, observations, today })
  const length = evaluation.days.length
  const isCurrent = !cycle.nextStartDate
  const peakDay = evaluation.days.find(day => day.isPeak)
  const peakCycleDay = peakDay?.cycleDay ?? null

  return {
    length,
    isCurrent,
    peakCycleDay,
    prePeakDays: peakCycleDay ? peakCycleDay - 1 : null,
    postPeakDays: peakCycleDay && !isCurrent ? length - peakCycleDay : null,
    missingDays: evaluation.days.filter(day => day.stamp === 'missing').length,
    daysWithFactors: evaluation.days.filter(
      day => ((day.observation as ObservationWithFactors | null)?.factors?.length ?? 0) > 0,
    ).length,
  }
}

export interface CycleHistoryStats {
  closedCycles: number
  shortest: number | null
  longest: number | null
}

/** Menor e maior duração entre ciclos encerrados. Só descreve o passado. */
export function describeHistory(summaries: CycleSummary[]): CycleHistoryStats {
  const lengths = summaries.filter(summary => !summary.isCurrent).map(summary => summary.length)
  return {
    closedCycles: lengths.length,
    shortest: lengths.length ? Math.min(...lengths) : null,
    longest: lengths.length ? Math.max(...lengths) : null,
  }
}
