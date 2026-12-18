/**
 * Vocabulário do módulo Planner: visibilidade dos itens e regras de repetição das tarefas.
 * Os valores ficam em inglês (enums do banco); os rótulos, em português.
 */

/** `private`: só quem criou vê. `shared`: todos os membros do espaço veem. */
export const plannerVisibilities = ['private', 'shared'] as const
export type PlannerVisibility = (typeof plannerVisibilities)[number]

export const visibilityLabels: Record<PlannerVisibility, string> = {
  private: 'Privada',
  shared: 'Compartilhada',
}

export const recurrenceFrequencies = ['daily', 'weekly', 'monthly', 'yearly'] as const
export type RecurrenceFrequency = (typeof recurrenceFrequencies)[number]

/**
 * Repetição de uma tarefa. `weekdays` (0 = domingo) só vale em `weekly`; vazio repete no mesmo dia
 * da semana. `monthDay` e `month` guardam o dia original para `monthly`/`yearly` não escorregarem
 * depois de um mês curto (31/jan → 28/fev → 31/mar).
 */
export interface PlannerRecurrence {
  freq: RecurrenceFrequency
  interval: number
  weekdays?: number[]
  monthDay?: number
  month?: number
}

const WEEKDAY_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

const FREQUENCY_SINGLE: Record<RecurrenceFrequency, string> = {
  daily: 'Todo dia',
  weekly: 'Toda semana',
  monthly: 'Todo mês',
  yearly: 'Todo ano',
}

const FREQUENCY_PLURAL: Record<RecurrenceFrequency, string> = {
  daily: 'dias',
  weekly: 'semanas',
  monthly: 'meses',
  yearly: 'anos',
}

export const frequencyLabels: Record<RecurrenceFrequency, string> = {
  daily: 'Diária',
  weekly: 'Semanal',
  monthly: 'Mensal',
  yearly: 'Anual',
}

export const weekdayLabels = WEEKDAY_SHORT

/** "Toda semana (seg, qua)", "A cada 2 meses". */
export function describeRecurrence(recurrence: PlannerRecurrence) {
  const base =
    recurrence.interval > 1
      ? `A cada ${recurrence.interval} ${FREQUENCY_PLURAL[recurrence.freq]}`
      : FREQUENCY_SINGLE[recurrence.freq]

  if (recurrence.freq === 'weekly' && recurrence.weekdays && recurrence.weekdays.length > 0) {
    const days = [...recurrence.weekdays].sort((a, b) => a - b).map(day => WEEKDAY_SHORT[day])
    return `${base} (${days.join(', ')})`
  }
  return base
}
