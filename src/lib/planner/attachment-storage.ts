import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'

import { del, get, put } from '@vercel/blob'

/**
 * Onde ficam as imagens das notas. Em produção, Vercel Blob num store **privado**: os arquivos só
 * saem por `/api/planner/attachments/{id}`, que confere o acesso à nota. Em `pnpm dev` sem
 * `BLOB_READ_WRITE_TOKEN`, ficam em `.planner-uploads/` (fora do git).
 */

const LOCAL_DIR = path.join(process.cwd(), '.planner-uploads')

function hasBlobStore() {
  return !!process.env.BLOB_READ_WRITE_TOKEN || !!process.env.BLOB_STORE_ID
}

function localDiskEnabled() {
  return !hasBlobStore() && process.env.NODE_ENV === 'development'
}

export function isAttachmentStorageConfigured() {
  return hasBlobStore() || localDiskEnabled()
}

/** Caminho no disco local, sem permitir sair da pasta (os nomes são gerados pelo servidor). */
function localPath(pathname: string) {
  const file = path.resolve(LOCAL_DIR, pathname)
  if (!file.startsWith(`${LOCAL_DIR}${path.sep}`)) throw new Error('Caminho de anexo inválido')
  return file
}

export async function storeAttachment(pathname: string, body: Buffer, contentType: string) {
  if (hasBlobStore()) {
    const blob = await put(pathname, body, { access: 'private', contentType })
    return blob.pathname
  }
  if (localDiskEnabled()) {
    const file = localPath(pathname)
    await mkdir(path.dirname(file), { recursive: true })
    await writeFile(file, body)
    return pathname
  }
  throw new Error('Armazenamento de imagens não configurado')
}

/** Conteúdo do arquivo; `null` se não existir mais. */
export async function readAttachment(
  pathname: string,
): Promise<ReadableStream<Uint8Array> | Uint8Array<ArrayBuffer> | null> {
  if (hasBlobStore()) {
    const result = await get(pathname, { access: 'private' })
    if (result?.statusCode !== 200) return null
    return result.stream
  }
  if (localDiskEnabled()) {
    try {
      return new Uint8Array(await readFile(localPath(pathname)))
    } catch {
      return null
    }
  }
  return null
}

/** Apaga os arquivos. Falhas não interrompem quem chama: o registro no banco já foi removido. */
export async function deleteAttachments(pathnames: string[]) {
  if (pathnames.length === 0) return
  try {
    if (hasBlobStore()) {
      await del(pathnames)
      return
    }
    if (localDiskEnabled()) {
      await Promise.all(pathnames.map(pathname => rm(localPath(pathname), { force: true })))
    }
  } catch (error) {
    console.error('Erro ao apagar imagens do Planner:', error)
  }
}
