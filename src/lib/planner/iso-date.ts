/**
 * Datas do Planner como `YYYY-MM-DD` (dia civil no Brasil). As contas usam meia-noite UTC para não
 * depender do fuso do servidor nem do aparelho.
 */

export type IsoDate = string

const DAY_MS = 24 * 60 * 60 * 1000

function toUtcMs(date: IsoDate) {
  const [year, month, day] = date.split('-').map(Number)
  return Date.UTC(year, month - 1, day)
}

function fromUtcMs(ms: number): IsoDate {
  return new Date(ms).toISOString().slice(0, 10)
}

/** Hoje no fuso do Brasil, no servidor (UTC) ou no aparelho (qualquer fuso). */
export function todayIso(now = new Date()): IsoDate {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

export function isIsoDate(value: unknown): value is IsoDate {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  return fromUtcMs(toUtcMs(value)) === value
}

export function addDays(date: IsoDate, days: number): IsoDate {
  return fromUtcMs(toUtcMs(date) + days * DAY_MS)
}

/** Dias de `from` até `to` (positivo se `to` vem depois). */
export function diffDays(from: IsoDate, to: IsoDate) {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / DAY_MS)
}

/** 0 = domingo. */
export function weekday(date: IsoDate) {
  return new Date(toUtcMs(date)).getUTCDay()
}

export function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

/** Monta a data com o dia limitado ao último do mês (31 em fevereiro vira 28 ou 29). */
export function clampedDate(year: number, month: number, day: number): IsoDate {
  const safeDay = Math.min(day, daysInMonth(year, month))
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`
}

export function parseIso(date: IsoDate) {
  const [year, month, day] = date.split('-').map(Number)
  return { year, month, day }
}

/** Soma meses mantendo `day` (ou o dia da data) limitado ao fim do mês. */
export function addMonths(date: IsoDate, months: number, day?: number): IsoDate {
  const parts = parseIso(date)
  const index = parts.year * 12 + (parts.month - 1) + months
  return clampedDate(Math.floor(index / 12), (index % 12) + 1, day ?? parts.day)
}

export function minDate(...dates: Array<IsoDate | null | undefined>): IsoDate | null {
  const present = dates.filter((date): date is IsoDate => !!date)
  if (present.length === 0) return null
  // ISO em texto ordena como data.
  return [...present].sort()[0]
}

/** Converte o `Date` local de um seletor para `YYYY-MM-DD`. */
export function localDateToIso(date: Date): IsoDate {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function isoToLocalDate(date: IsoDate): Date {
  const { year, month, day } = parseIso(date)
  return new Date(year, month - 1, day)
}

/** `dd/mm`, com o ano só quando não é o de `today`. */
export function formatShort(date: IsoDate, today?: IsoDate) {
  const { year, month, day } = parseIso(date)
  const base = `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}`
  return today && parseIso(today).year === year ? base : `${base}/${year}`
}

/** "qua., 17 de dez." */
export function formatWeekday(date: IsoDate) {
  return isoToLocalDate(date).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' })
}

/** "quarta-feira, 17 de dezembro de 2026" */
export function formatLong(date: IsoDate) {
  return isoToLocalDate(date).toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

/** "dezembro de 2026" */
export function formatMonth(date: IsoDate) {
  return isoToLocalDate(date).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
}

/** Hoje, Amanhã, Ontem ou a data curta. */
export function relativeDayLabel(date: IsoDate, today: IsoDate) {
  const diff = diffDays(today, date)
  if (diff === 0) return 'Hoje'
  if (diff === 1) return 'Amanhã'
  if (diff === -1) return 'Ontem'
  return formatShort(date, today)
}
