'use client'

import type { JSONContent } from '@tiptap/react'
import dynamic from 'next/dynamic'
import { useParams, useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'

import type { UpdatePlannerNoteValues } from '@/app/db/schemas/planner-note-schema'

import { NoteDetailsSheet } from '@/components/planner/note-details-sheet'
import { SharedMark } from '@/components/planner/visibility-field'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button, IconButton } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { EmptyState } from '@/components/ui/empty-state'
import { Icon, type IconName } from '@/components/ui/icon'
import { PageActions } from '@/components/ui/page-actions'
import { PageHeader, type PageHeaderCrumb } from '@/components/ui/page-header'
import { Skeleton } from '@/components/ui/skeleton'

import {
  type PlannerNoteDetail,
  useDeletePlannerNote,
  usePlannerFolders,
  usePlannerNote,
  useUpdatePlannerNote,
} from '@/hooks/use-planner'

import { folderPath } from '@/lib/planner/folder-tree'
import { formatShort, todayIso } from '@/lib/planner/iso-date'
import { routes } from '@/lib/routes'
import { cn } from '@/lib/utils'

const NoteEditor = dynamic(() => import('@/components/planner/note-editor'), {
  ssr: false,
  loading: () => <EditorSkeleton />,
})

/** Espera depois da última tecla antes de salvar. */
const AUTOSAVE_DELAY_MS = 800

type SaveState = 'saved' | 'pending' | 'saving' | 'error'

const saveStatus: Record<SaveState, { icon: IconName; label: string; className?: string }> = {
  saved: { icon: 'check', label: 'Salvo' },
  pending: { icon: 'cloud', label: 'Editando...' },
  saving: { icon: 'cloud', label: 'Salvando...' },
  error: { icon: 'cloud-off', label: 'Não salvo. Tentando de novo ao editar.', className: 'text-error-text' },
}

function EditorSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <Skeleton className="h-10 w-full rounded-lg" />
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-4 w-2/3" />
      <Skeleton className="h-4 w-1/2" />
    </div>
  )
}

export default function PlannerNotePage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const noteQuery = usePlannerNote(id)

  if (noteQuery.isLoading) {
    return (
      <>
        <PageHeader
          variant="route"
          breadcrumb={[{ label: 'Planner', href: routes.frontend.admin.planner.index }]}
          title="Nota"
        />
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
          <Skeleton className="h-9 w-2/3" />
          <EditorSkeleton />
        </div>
      </>
    )
  }

  if (!noteQuery.data) {
    return (
      <>
        <PageHeader
          variant="route"
          breadcrumb={[{ label: 'Planner', href: routes.frontend.admin.planner.index }]}
          title="Nota"
        />
        <EmptyState
          bordered
          icon="file-text"
          title="Nota não encontrada"
          description="Ela pode ter sido excluída, estar em outro espaço ou ser privada de outra pessoa."
          action={<Button onClick={() => router.push(routes.frontend.admin.planner.folders)}>Ver pastas</Button>}
        />
      </>
    )
  }

  return <NoteView key={noteQuery.data.id} note={noteQuery.data} />
}

/**
 * Salvamento automático: junta as mudanças (título e documento) e manda uma de cada vez, 800 ms
 * depois da última edição. Também salva ao sair da tela ou esconder o app.
 */
function useNoteAutosave(noteId: string) {
  const { mutateAsync } = useUpdatePlannerNote()
  const pending = useRef<UpdatePlannerNoteValues>({})
  const timer = useRef<number | undefined>(undefined)
  const inFlight = useRef(false)
  const [state, setState] = useState<SaveState>('saved')

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current)
    if (inFlight.current || Object.keys(pending.current).length === 0) return

    const data = pending.current
    pending.current = {}
    inFlight.current = true
    setState('saving')
    try {
      await mutateAsync({ id: noteId, data })
      inFlight.current = false
      if (Object.keys(pending.current).length > 0) void flush()
      else setState('saved')
    } catch {
      inFlight.current = false
      // O que não foi salvo volta para a fila; o que foi digitado depois tem prioridade.
      pending.current = { ...data, ...pending.current }
      setState('error')
    }
  }, [mutateAsync, noteId])

  const schedule = useCallback(
    (data: UpdatePlannerNoteValues) => {
      pending.current = { ...pending.current, ...data }
      setState(current => (current === 'saving' ? current : 'pending'))
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => void flush(), AUTOSAVE_DELAY_MS)
    },
    [flush],
  )

  /** Descarta o que falta salvar (antes de excluir a nota). */
  const discard = useCallback(() => {
    window.clearTimeout(timer.current)
    pending.current = {}
  }, [])

  useEffect(() => {
    const hasUnsaved = () => inFlight.current || Object.keys(pending.current).length > 0
    const onHide = () => {
      if (document.visibilityState === 'hidden') void flush()
    }
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!hasUnsaved()) return
      void flush()
      event.preventDefault()
    }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('beforeunload', onBeforeUnload)
      // Saiu da tela da nota pelo app: manda o que faltava.
      void flush()
    }
  }, [flush])

  return { state, schedule, flush, discard }
}

function NoteView({ note }: { note: PlannerNoteDetail }) {
  const router = useRouter()
  const today = todayIso()
  const { data: folders = [] } = usePlannerFolders(note.spaceId)
  const deleteNote = useDeletePlannerNote()
  const autosave = useNoteAutosave(note.id)

  const [title, setTitle] = useState(note.title)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const editable = note.canEdit

  const handleContentChange = useCallback(
    (content: JSONContent, text: string) =>
      autosave.schedule({ content: content as UpdatePlannerNoteValues['content'], contentText: text }),
    [autosave.schedule],
  )

  const path = note.folderId ? folderPath(folders, note.folderId) : []
  const breadcrumb: PageHeaderCrumb[] = note.folderId
    ? [
        { label: 'Pastas', href: routes.frontend.admin.planner.folders },
        ...path.map(item => ({ label: item.name, href: routes.frontend.admin.planner.folder(item.id) })),
      ]
    : note.date
      ? [
          {
            label: note.date === today ? 'Hoje' : formatShort(note.date, today),
            href: routes.frontend.admin.planner.day(note.date),
          },
        ]
      : [
          { label: 'Pastas', href: routes.frontend.admin.planner.folders },
          { label: 'Sem pasta', href: routes.frontend.admin.planner.folder('none') },
        ]
  const backHref = breadcrumb[breadcrumb.length - 1]?.href ?? routes.frontend.admin.planner.index

  const status = saveStatus[autosave.state]
  const meta = [
    note.date ? `Nota do dia ${formatShort(note.date, today)}` : null,
    editable ? null : 'Somente leitura',
  ].filter(Boolean)

  return (
    <>
      <PageHeader
        variant="route"
        breadcrumb={breadcrumb}
        title={title.trim() || 'Sem título'}
        status={<SharedMark visibility={note.visibility} />}
        meta={meta.length > 0 ? meta.join(' · ') : undefined}
      />

      <PageActions
        actions={
          <>
            <Button icon="sliders" onClick={() => setDetailsOpen(true)}>
              Detalhes
            </Button>
            {editable && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <IconButton icon="more-horizontal" label="Mais ações da nota" variant="outline" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem variant="destructive" onSelect={() => setConfirmDelete(true)}>
                    <Icon name="trash" />
                    Excluir nota
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </>
        }>
        {editable && (
          <p
            role="status"
            aria-live="polite"
            className={cn('text-muted-foreground inline-flex items-center gap-1.5 text-sm', status.className)}>
            <Icon name={status.icon} size={16} />
            {status.label}
          </p>
        )}
      </PageActions>

      <div className="mx-auto flex w-full max-w-3xl flex-col gap-2">
        {/* O wrapper dá o tamanho: abaixo de `lg` os campos usam `max(16px, 1em)` (globals.css). */}
        <div className="text-2xl leading-8 font-semibold">
          <input
            aria-label="Título da nota"
            value={title}
            onChange={event => {
              setTitle(event.target.value)
              autosave.schedule({ title: event.target.value })
            }}
            onKeyDown={event => event.key === 'Enter' && event.preventDefault()}
            placeholder="Sem título"
            maxLength={200}
            readOnly={!editable}
            className="text-foreground placeholder:text-muted-foreground w-full border-0 bg-transparent px-1 py-1 text-2xl leading-8 font-semibold outline-none"
          />
        </div>
        <NoteEditor
          noteId={note.id}
          initialContent={note.content as JSONContent | null}
          editable={editable}
          onChange={handleContentChange}
        />
      </div>

      <NoteDetailsSheet open={detailsOpen} onOpenChange={setDetailsOpen} note={note} />

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent destructive>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir a nota?</AlertDialogTitle>
            <AlertDialogDescription>
              O texto e as imagens da nota são apagados. Não dá para desfazer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel />
            <AlertDialogAction
              onClick={() => {
                autosave.discard()
                deleteNote.mutate({ id: note.id, spaceId: note.spaceId }, { onSuccess: () => router.replace(backHref) })
              }}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
