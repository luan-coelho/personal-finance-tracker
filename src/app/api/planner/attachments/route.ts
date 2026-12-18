import { randomUUID } from 'node:crypto'

import { type NextRequest, NextResponse } from 'next/server'

import { isAttachmentStorageConfigured, storeAttachment } from '@/lib/planner/attachment-storage'
import { attachmentUrl, plannerErrorResponse } from '@/lib/planner/planner-api'
import { canEditItem, forbidden, getPlannerItemContext } from '@/lib/planner-access'

import { PlannerAttachmentService } from '@/services/planner-attachment-service'
import { PlannerNoteService } from '@/services/planner-note-service'

/** Abaixo do limite de corpo das funções da Vercel (4,5 MB); o app reduz a imagem antes de enviar. */
const MAX_BYTES = 4 * 1024 * 1024

/** Tipos aceitos e a assinatura dos primeiros bytes de cada um (o tipo declarado não basta). */
const IMAGE_TYPES: Record<string, { extension: string; matches: (bytes: Uint8Array) => boolean }> = {
  'image/webp': {
    extension: 'webp',
    matches: bytes => ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WEBP',
  },
  'image/png': { extension: 'png', matches: bytes => bytes[0] === 0x89 && ascii(bytes, 1, 4) === 'PNG' },
  'image/jpeg': { extension: 'jpg', matches: bytes => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff },
  'image/gif': { extension: 'gif', matches: bytes => ascii(bytes, 0, 4) === 'GIF8' },
}

function ascii(bytes: Uint8Array, start: number, end: number) {
  return String.fromCharCode(...bytes.subarray(start, end))
}

function optionalDimension(value: FormDataEntryValue | null) {
  const number = Number(value)
  return Number.isInteger(number) && number > 0 && number < 100_000 ? number : null
}

/** Envia uma imagem para a nota (`multipart/form-data`: `file`, `noteId`, `width`, `height`). */
export async function POST(request: NextRequest) {
  try {
    const form = await request.formData()
    const file = form.get('file')
    const noteId = form.get('noteId')

    if (typeof noteId !== 'string') {
      return NextResponse.json({ error: 'Nota não informada' }, { status: 400 })
    }
    const access = await getPlannerItemContext(await PlannerNoteService.findById(noteId), 'Nota não encontrada')
    if (!access.ok) return access.response
    if (!canEditItem(access.context, access.item)) return forbidden()

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Nenhuma imagem enviada' }, { status: 400 })
    }
    const type = IMAGE_TYPES[file.type]
    if (!type) {
      return NextResponse.json({ error: 'Envie uma imagem PNG, JPG, WebP ou GIF' }, { status: 415 })
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'A imagem passou de 4 MB' }, { status: 413 })
    }
    if (!isAttachmentStorageConfigured()) {
      return NextResponse.json({ error: 'Armazenamento de imagens não configurado' }, { status: 503 })
    }

    const bytes = new Uint8Array(await file.arrayBuffer())
    if (!type.matches(bytes)) {
      return NextResponse.json({ error: 'O arquivo não é uma imagem válida' }, { status: 415 })
    }

    const id = randomUUID()
    const note = access.item
    const pathname = await storeAttachment(
      `planner/${note.spaceId}/${note.id}/${id}.${type.extension}`,
      Buffer.from(bytes),
      file.type,
    )

    const width = optionalDimension(form.get('width'))
    const height = optionalDimension(form.get('height'))
    await PlannerAttachmentService.create({
      id,
      spaceId: note.spaceId,
      noteId: note.id,
      blobPathname: pathname,
      contentType: file.type,
      size: bytes.byteLength,
      width,
      height,
      createdBy: access.context.userId,
    })

    return NextResponse.json({ id, url: attachmentUrl(id), width, height }, { status: 201 })
  } catch (error) {
    return plannerErrorResponse(error, 'Erro ao enviar a imagem')
  }
}
