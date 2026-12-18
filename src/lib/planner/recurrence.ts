import { addDays, addMonths, clampedDate, diffDays, type IsoDate, parseIso, weekday } from './iso-date'
import type { PlannerRecurrence } from './planner-meta'

export interface RecurringDates {
  doDate: IsoDate | null
  dueDate: IsoDate | null
}

/** Limite de segurança para recuperar atrasos longos (ex.: diária parada há anos). */
const MAX_STEPS = 5000

/** Data que a repetição segue: o "Fazer em"; sem ele, o prazo. */
export function recurrenceAnchor(dates: RecurringDates): IsoDate | null {
  return dates.doDate ?? dates.dueDate
}

/**
 * Ajusta a regra à data-âncora: intervalo inteiro ≥ 1, dias da semana válidos (sem nenhum, o da
 * âncora) e o dia do mês/mês original para `monthly`/`yearly`. Chame ao criar a tarefa ou ao mudar
 * a regra ou as datas; as próximas ocorrências copiam a regra sem normalizar de novo.
 */
export function normalizeRecurrence(recurrence: PlannerRecurrence, anchor: IsoDate): PlannerRecurrence {
  const interval = Math.min(999, Math.max(1, Math.floor(recurrence.interval || 1)))
  const { month, day } = parseIso(anchor)

  switch (recurrence.freq) {
    case 'daily':
      return { freq: 'daily', interval }
    case 'weekly': {
      const weekdays = [...new Set(recurrence.weekdays ?? [])]
        .filter(value => Number.isInteger(value) && value >= 0 && value <= 6)
        .sort((a, b) => a - b)
      return { freq: 'weekly', interval, weekdays: weekdays.length > 0 ? weekdays : [weekday(anchor)] }
    }
    case 'monthly':
      return { freq: 'monthly', interval, monthDay: day }
    case 'yearly':
      return { freq: 'yearly', interval, month, monthDay: day }
  }
}

function startOfWeek(date: IsoDate) {
  return addDays(date, -weekday(date))
}

/** Próxima data da regra depois de `date` (um passo). */
export function advance(date: IsoDate, recurrence: PlannerRecurrence): IsoDate {
  const interval = Math.max(1, recurrence.interval)

  switch (recurrence.freq) {
    case 'daily':
      return addDays(date, interval)
    case 'weekly': {
      const days = new Set(recurrence.weekdays?.length ? recurrence.weekdays : [weekday(date)])
      const firstWeek = startOfWeek(date)
      // Procura no resto desta semana e nas semanas válidas seguintes (a cada `interval`).
      for (let offset = 1; offset <= 7 * (interval + 1); offset++) {
        const candidate = addDays(date, offset)
        const week = diffDays(firstWeek, startOfWeek(candidate)) / 7
        if (week % interval === 0 && days.has(weekday(candidate))) return candidate
      }
      return addDays(date, 7 * interval)
    }
    case 'monthly':
      return addMonths(date, interval, recurrence.monthDay)
    case 'yearly': {
      const { year, month, day } = parseIso(date)
      return clampedDate(year + interval, recurrence.month ?? month, recurrence.monthDay ?? day)
    }
  }
}

/**
 * Datas da próxima ocorrência ao concluir uma tarefa recorrente. A âncora avança pela regra até
 * passar de `today` (concluir com atraso não cria uma ocorrência já atrasada); a outra data anda o
 * mesmo número de dias, mantendo a distância entre "Fazer em" e prazo. `null` sem nenhuma data.
 */
export function nextOccurrence(
  dates: RecurringDates,
  recurrence: PlannerRecurrence,
  today: IsoDate,
): RecurringDates | null {
  const anchor = recurrenceAnchor(dates)
  if (!anchor) return null

  let next = advance(anchor, recurrence)
  for (let step = 0; next <= today && step < MAX_STEPS; step++) {
    next = advance(next, recurrence)
  }

  const delta = diffDays(anchor, next)
  if (dates.doDate) {
    return { doDate: next, dueDate: dates.dueDate ? addDays(dates.dueDate, delta) : null }
  }
  return { doDate: null, dueDate: next }
}
