import type { NextResponse } from 'next/server'
import { ZodError } from 'zod'

import { cycleErrorResponse } from '@/lib/cycle/cycle-api'

/** Resposta de erro das rotas do Planner: validação vira 400, duplicidade 409, o resto 500 (com log). */
export function plannerErrorResponse(error: unknown, fallback: string): NextResponse {
  if (!(error instanceof ZodError)) {
    console.error(`${fallback}:`, error)
  }
  return cycleErrorResponse(error, fallback)
}

/** Escapa `%`, `_` e `\` para usar o texto da busca dentro de um `ILIKE`. */
export function likePattern(query: string) {
  return `%${query.replace(/[\\%_]/g, char => `\\${char}`)}%`
}

const ATTACHMENT_SRC = /^\/api\/planner\/attachments\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i

/** Ids dos anexos que o documento da nota usa (nós `image` com `src` da rota de anexos). */
export function referencedAttachmentIds(content: unknown): Set<string> {
  const ids = new Set<string>()
  const visit = (node: unknown) => {
    if (!node || typeof node !== 'object') return
    const value = node as { type?: unknown; attrs?: { src?: unknown }; content?: unknown }
    if (value.type === 'image' && typeof value.attrs?.src === 'string') {
      const match = ATTACHMENT_SRC.exec(value.attrs.src)
      if (match) ids.add(match[1].toLowerCase())
    }
    if (Array.isArray(value.content)) value.content.forEach(visit)
  }
  visit(content)
  return ids
}

export function attachmentUrl(id: string) {
  return `/api/planner/attachments/${id}`
}
