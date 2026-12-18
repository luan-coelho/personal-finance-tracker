import { NextResponse } from 'next/server'
import { ZodError } from 'zod'

import { formatDateISO } from '@/lib/date-utils'

/** Hoje no Brasil (`YYYY-MM-DD`), mesmo com o servidor em UTC. */
export function todayInBrazil() {
  return formatDateISO(new Date())
}

export function isIsoDate(value: string | null): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))
}

/** Violação de unicidade do Postgres; o Drizzle às vezes embrulha o erro do driver em `cause`. */
function isUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  if ('code' in error && error.code === '23505') return true
  return 'cause' in error && isUniqueViolation(error.cause)
}

/** Resposta de erro das rotas do Ciclo: validação vira 400, duplicidade 409, o resto 500. */
export function cycleErrorResponse(error: unknown, fallback: string, conflictMessage = 'Registro duplicado') {
  if (error instanceof ZodError) {
    return NextResponse.json({ error: error.issues[0]?.message ?? fallback }, { status: 400 })
  }
  if (isUniqueViolation(error)) {
    return NextResponse.json({ error: conflictMessage }, { status: 409 })
  }
  return NextResponse.json({ error: fallback }, { status: 500 })
}
