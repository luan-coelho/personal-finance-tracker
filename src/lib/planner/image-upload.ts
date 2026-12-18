'use client'

import { routes } from '@/lib/routes'

/** Lado maior depois de reduzir: nítido para prints de tela e leve para o celular. */
const MAX_SIDE = 2000
const MAX_INPUT_BYTES = 10 * 1024 * 1024
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024
const QUALITY = 0.85

export interface UploadedImage {
  id: string
  url: string
  width: number | null
  height: number | null
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string) {
  return new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, QUALITY))
}

/**
 * Reduz a imagem para no máximo 2000px e converte para WebP (ou JPEG, onde o navegador não gera
 * WebP). GIF vai como está, para não perder a animação.
 */
async function prepareImage(file: File): Promise<{ blob: Blob; width: number | null; height: number | null }> {
  if (file.size > MAX_INPUT_BYTES) throw new Error('A imagem passou de 10 MB')
  if (file.type === 'image/gif') return { blob: file, width: null, height: null }

  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const width = Math.round(bitmap.width * scale)
  const height = Math.round(bitmap.height * scale)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Não foi possível preparar a imagem')
  context.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()

  let blob = await canvasToBlob(canvas, 'image/webp')
  if (blob?.type !== 'image/webp') blob = await canvasToBlob(canvas, 'image/jpeg')
  if (!blob) throw new Error('Não foi possível preparar a imagem')
  return { blob, width, height }
}

export function isImageFile(file: File) {
  return /^image\/(png|jpe?g|webp|gif|heic|heif)$/i.test(file.type)
}

/** Prepara e envia a imagem para a nota; devolve a URL protegida que vai no `<img>`. */
export async function uploadNoteImage(noteId: string, file: File): Promise<UploadedImage> {
  const prepared = await prepareImage(file)
  if (prepared.blob.size > MAX_UPLOAD_BYTES) throw new Error('A imagem ficou maior que 4 MB mesmo reduzida')

  const extension = prepared.blob.type.split('/')[1] ?? 'img'
  const form = new FormData()
  form.append('file', prepared.blob, `imagem.${extension}`)
  form.append('noteId', noteId)
  if (prepared.width) form.append('width', String(prepared.width))
  if (prepared.height) form.append('height', String(prepared.height))

  // Sem `requestJson`: ele força JSON, e aqui o navegador precisa montar o multipart.
  const response = await fetch(routes.api.planner.attachments, { method: 'POST', body: form })
  const body = await response.json().catch(() => null)
  if (!response.ok) throw new Error(body?.error || 'Erro ao enviar a imagem')
  return body as UploadedImage
}
