import { addMonths, diffDays, formatMonth, formatWeekday, type IsoDate, minDate, parseIso } from './iso-date'

/** O que o agrupamento precisa de uma tarefa. */
export interface BucketTask {
  id: string
  doDate: IsoDate | null
  dueDate: IsoDate | null
  completedOn: IsoDate | null
  position: number
  createdAt: string | Date
}

export interface DayBuckets<T> {
  /** Só no dia de hoje: abertas com "Fazer em" ou prazo já passados. */
  overdue: T[]
  /** Abertas com "Fazer em" no dia. */
  planned: T[]
  /** Abertas que vencem no dia (sem "Fazer em" nele). */
  due: T[]
  /** Concluídas no dia, ou marcadas para ele e já concluídas. */
  done: T[]
}

export interface UpcomingGroup<T> {
  key: string
  label: string
  tasks: T[]
}

export function isCompleted(task: Pick<BucketTask, 'completedOn'>) {
  return task.completedOn !== null
}

export function isOverdue(task: BucketTask, today: IsoDate) {
  if (isCompleted(task)) return false
  return (!!task.doDate && task.doDate < today) || (!!task.dueDate && task.dueDate < today)
}

/** Data que posiciona a tarefa na linha do tempo: a menor entre "Fazer em" e prazo. */
export function taskDate(task: Pick<BucketTask, 'doDate' | 'dueDate'>) {
  return minDate(task.doDate, task.dueDate)
}

function byPosition<T extends BucketTask>(a: T, b: T) {
  if (a.position !== b.position) return a.position - b.position
  return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
}

function byDateThenPosition<T extends BucketTask>(a: T, b: T) {
  const dateA = taskDate(a) ?? ''
  const dateB = taskDate(b) ?? ''
  if (dateA !== dateB) return dateA < dateB ? -1 : 1
  return byPosition(a, b)
}

/**
 * Seções do dia `day`. Em hoje, as abertas atrasadas sobem para "Atrasadas"; em outros dias só
 * aparece o que é daquele dia (planejar amanhã não mostra pendências de antes).
 */
export function dayBuckets<T extends BucketTask>(tasks: T[], day: IsoDate, today: IsoDate): DayBuckets<T> {
  const buckets: DayBuckets<T> = { overdue: [], planned: [], due: [], done: [] }

  for (const task of tasks) {
    if (isCompleted(task)) {
      if (task.completedOn === day || task.doDate === day || task.dueDate === day) buckets.done.push(task)
      continue
    }
    if (day === today && isOverdue(task, today)) buckets.overdue.push(task)
    else if (task.doDate === day) buckets.planned.push(task)
    else if (task.dueDate === day) buckets.due.push(task)
  }

  buckets.overdue.sort(byDateThenPosition)
  buckets.planned.sort(byPosition)
  buckets.due.sort(byPosition)
  buckets.done.sort(byPosition)
  return buckets
}

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/**
 * "Próximos": abertas com data depois de hoje, por dia nos próximos 7 dias, por mês até 12 meses
 * e por ano depois disso. "Algum dia" (sem data nenhuma) fica em `someday`.
 */
export function upcomingGroups<T extends BucketTask>(
  tasks: T[],
  today: IsoDate,
): { groups: UpcomingGroup<T>[]; someday: T[] } {
  const groups = new Map<string, UpcomingGroup<T>>()
  const someday: T[] = []
  const yearAhead = addMonths(`${today.slice(0, 7)}-01`, 12)

  const open = tasks.filter(task => !isCompleted(task)).sort(byDateThenPosition)

  for (const task of open) {
    const date = taskDate(task)
    if (!date) {
      someday.push(task)
      continue
    }
    if (date <= today || isOverdue(task, today)) continue

    let key: string
    let label: string
    if (diffDays(today, date) <= 7) {
      key = `day:${date}`
      label = diffDays(today, date) === 1 ? 'Amanhã' : capitalize(formatWeekday(date))
    } else if (date < yearAhead) {
      key = `month:${date.slice(0, 7)}`
      label = capitalize(formatMonth(date))
    } else {
      key = `year:${parseIso(date).year}`
      label = String(parseIso(date).year)
    }

    const group = groups.get(key) ?? { key, label, tasks: [] }
    group.tasks.push(task)
    groups.set(key, group)
  }

  someday.sort(byPosition)
  return { groups: [...groups.values()], someday }
}
