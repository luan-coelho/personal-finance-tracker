import { addDays, type IsoDate } from '@/lib/cycle/rules'

/**
 * Conversões de data do módulo Ciclo. As datas do domínio são `YYYY-MM-DD` (dia civil no Brasil);
 * os seletores de data trabalham com `Date` local.
 */

/** Hoje no fuso do Brasil, mesmo que o aparelho esteja em outro fuso. */
export function todayIso(): IsoDate {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

export function isoToLocalDate(date: IsoDate): Date {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function localDateToIso(date: Date): IsoDate {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/** `dd/mm/aaaa`. */
export function formatIsoDate(date: IsoDate) {
  const [year, month, day] = date.split('-')
  return `${day}/${month}/${year}`
}

/** `dd/mm`. */
export function formatIsoShort(date: IsoDate) {
  const [, month, day] = date.split('-')
  return `${day}/${month}`
}

/** "qua., 17 de dez." */
export function formatIsoWeekday(date: IsoDate) {
  return isoToLocalDate(date).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' })
}

export function previousIsoDay(date: IsoDate) {
  return addDays(date, -1)
}
