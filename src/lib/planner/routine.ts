/**
 * Rotina semanal do Planner: itens com horário que valem para um ou mais dias da semana. É só um
 * guia de consulta (nada é marcado como feito). Horários são minutos desde a meia-noite, no
 * horário de Brasília.
 */

export const MINUTES_IN_DAY = 24 * 60

/** Nomes por extenso, na mesma ordem de `weekdayLabels` (0 = domingo). */
export const weekdayNames = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
]

/** O que as contas precisam de um item. */
export interface RoutineBlock {
  id: string
  title: string
  /** 0 = domingo. */
  weekdays: number[]
  startMinute: number
  /** `null`: sem fim marcado. Menor que o início: termina no dia seguinte. */
  endMinute: number | null
}

/** 390 → "06:30". */
export function formatMinute(minute: number) {
  return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`
}

/** "06:30" → 390; `null` se não for um horário. Aceita os segundos que alguns seletores devolvem. */
export function parseMinute(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/.exec(value)
  return match ? Number(match[1]) * 60 + Number(match[2]) : null
}

/** "06:30 – 06:45", ou só "06:30" sem fim. */
export function formatRange(item: Pick<RoutineBlock, 'startMinute' | 'endMinute'>) {
  const start = formatMinute(item.startMinute)
  return item.endMinute === null ? start : `${start} – ${formatMinute(item.endMinute)}`
}

/** Minuto atual no fuso do Brasil, o mesmo de `todayIso`. */
export function nowMinute(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const read = (type: 'hour' | 'minute') => Number(parts.find(part => part.type === type)?.value ?? 0)
  return read('hour') * 60 + read('minute')
}

/** Dias únicos e em ordem. */
export function normalizeWeekdays(weekdays: number[]) {
  return [...new Set(weekdays)].sort((a, b) => a - b)
}

/** O item termina só no dia seguinte (Dormir 23:00 – 06:30). */
export function crossesMidnight(item: Pick<RoutineBlock, 'startMinute' | 'endMinute'>) {
  return item.endMinute !== null && item.endMinute < item.startMinute
}

function duration(item: RoutineBlock) {
  if (item.endMinute === null) return 0
  return crossesMidnight(item) ? item.endMinute + MINUTES_IN_DAY - item.startMinute : item.endMinute - item.startMinute
}

/** Itens do dia por horário; no empate, o mais curto primeiro ("Acordar" antes de "Escovar os dentes"). */
export function itemsForWeekday<T extends RoutineBlock>(items: T[], weekday: number): T[] {
  return items
    .filter(item => item.weekdays.includes(weekday))
    .sort(
      (a, b) => a.startMinute - b.startMinute || duration(a) - duration(b) || a.title.localeCompare(b.title, 'pt-BR'),
    )
}

/**
 * O que está acontecendo no minuto `minute` do dia `weekday` e o que ainda vem nele.
 * - Sem fim marcado, o item vale até o próximo início (ou até a meia-noite).
 * - `current` pode ter mais de um item (horários sobrepostos) ou nenhum (intervalo livre), e
 *   inclui o da véspera que ainda não terminou.
 */
export function routineNow<T extends RoutineBlock>(
  items: T[],
  weekday: number,
  minute: number,
): { current: T[]; next: T[] } {
  const today = itemsForWeekday(items, weekday)
  const yesterday = itemsForWeekday(items, (weekday + 6) % 7)

  const fromYesterday = yesterday.filter(item => crossesMidnight(item) && minute < (item.endMinute as number))
  const active = today.filter(item => {
    if (minute < item.startMinute) return false
    if (crossesMidnight(item)) return true
    const end =
      item.endMinute ?? today.find(other => other.startMinute > item.startMinute)?.startMinute ?? MINUTES_IN_DAY
    return minute < end
  })

  return { current: [...fromYesterday, ...active], next: today.filter(item => item.startMinute > minute) }
}

/**
 * Copia o dia `from` para os dias `to`, que ficam iguais a ele. Devolve só o que muda: os novos
 * dias de cada item e os itens que ficaram sem nenhum dia.
 */
export function copyWeekday(
  items: Array<Pick<RoutineBlock, 'id' | 'weekdays'>>,
  from: number,
  to: number[],
): { updates: Array<{ id: string; weekdays: number[] }>; deletedIds: string[] } {
  const targets = new Set(to.filter(day => day !== from))
  const updates: Array<{ id: string; weekdays: number[] }> = []
  const deletedIds: string[] = []

  for (const item of items) {
    const kept = item.weekdays.filter(day => !targets.has(day))
    const weekdays = normalizeWeekdays(item.weekdays.includes(from) ? [...kept, ...targets] : kept)
    if (weekdays.length === 0) deletedIds.push(item.id)
    else if (weekdays.join() !== normalizeWeekdays(item.weekdays).join()) updates.push({ id: item.id, weekdays })
  }
  return { updates, deletedIds }
}

/** Dias que sobram no item original quando `weekday` passa a ter um item só dele. */
export function splitWeekday(weekdays: number[], weekday: number) {
  return normalizeWeekdays(weekdays.filter(day => day !== weekday))
}

/** "Todos os dias", "seg a qui", "seg, qua, sex". */
export function describeWeekdays(weekdays: number[], labels: string[]) {
  const days = normalizeWeekdays(weekdays)
  if (days.length === 7) return 'Todos os dias'
  const isRun = days.length > 2 && days.every((day, index) => index === 0 || day === days[index - 1] + 1)
  if (isRun) return `${labels[days[0]]} a ${labels[days[days.length - 1]]}`
  return days.map(day => labels[day]).join(', ')
}
