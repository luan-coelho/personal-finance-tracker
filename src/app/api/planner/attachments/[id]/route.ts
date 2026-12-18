import { type NextRequest, NextResponse } from 'next/server'

import { readAttachment } from '@/lib/planner/attachment-storage'
import { plannerErrorResponse } from '@/lib/planner/planner-api'
import { getPlannerItemContext } from '@/lib/planner-access'

import { PlannerAttachmentService } from '@/services/planner-attachment-service'
import { PlannerNoteService } from '@/services/planner-note-service'

const NOT_FOUND = 'Imagem não encontrada'

type Params = { params: Promise<{ id: string }> }

/**
 * Entrega a imagem só para quem pode ver a nota dela. O arquivo de um id nunca muda, então o
 * navegador guarda em cache (privado: nunca em proxies ou CDN).
 */
export async function GET(_request: NextRequest, { params }: Params) {
  try {
    const { id } = await params
    const attachment = /^[0-9a-f-]{36}$/i.test(id) ? await PlannerAttachmentService.findById(id) : null
    if (!attachment) return NextResponse.json({ error: NOT_FOUND }, { status: 404 })

    const access = await getPlannerItemContext(await PlannerNoteService.findById(attachment.noteId), NOT_FOUND)
    if (!access.ok) return access.response

    const body = await readAttachment(attachment.blobPathname)
    if (!body) return NextResponse.json({ error: NOT_FOUND }, { status: 404 })

    return new NextResponse(body, {
      headers: {
        'Content-Type': attachment.contentType,
        'Content-Disposition': 'inline',
        'Cache-Control': 'private, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (error) {
    return plannerErrorResponse(error, 'Erro ao carregar a imagem')
  }
}
