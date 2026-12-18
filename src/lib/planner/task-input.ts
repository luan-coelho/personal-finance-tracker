import { NextResponse } from 'next/server'

import type { IsoDate } from '@/lib/planner/iso-date'
import type { PlannerRecurrence } from '@/lib/planner/planner-meta'
import { normalizeRecurrence, recurrenceAnchor } from '@/lib/planner/recurrence'

export type TaskDatesResult =
  | { ok: true; doDate: IsoDate | null; dueDate: IsoDate | null; recurrence: PlannerRecurrence | null }
  | { ok: false; response: NextResponse }

/**
 * Junta as datas e a repetição pedidas com as atuais. Repetição precisa de uma data para seguir e
 * é normalizada (dia do mês, dias da semana) sempre que a regra ou as datas mudam.
 */
export function resolveTaskDates(
  input: { doDate?: IsoDate | null; dueDate?: IsoDate | null; recurrence?: PlannerRecurrence | null },
  current?: { doDate: IsoDate | null; dueDate: IsoDate | null; recurrence: PlannerRecurrence | null },
): TaskDatesResult {
  const doDate = input.doDate !== undefined ? input.doDate : (current?.doDate ?? null)
  const dueDate = input.dueDate !== undefined ? input.dueDate : (current?.dueDate ?? null)
  const recurrence = input.recurrence !== undefined ? input.recurrence : (current?.recurrence ?? null)

  if (!recurrence) return { ok: true, doDate, dueDate, recurrence: null }

  const anchor = recurrenceAnchor({ doDate, dueDate })
  if (!anchor) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Tarefa que se repete precisa de "Fazer em" ou de um prazo' },
        { status: 400 },
      ),
    }
  }

  const changed =
    input.recurrence !== undefined || input.doDate !== undefined || input.dueDate !== undefined || !current
  return { ok: true, doDate, dueDate, recurrence: changed ? normalizeRecurrence(recurrence, anchor) : recurrence }
}
