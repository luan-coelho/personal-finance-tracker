'use client'

import { useParams, useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'

import { FolderDialog } from '@/components/planner/folder-dialog'
import { NoteListItem } from '@/components/planner/note-list-item'
import { usePlannerComposer } from '@/components/planner/planner-composer'
import { PlannerSection } from '@/components/planner/planner-section'
import { PlannerListSkeleton, PlannerNoSpace } from '@/components/planner/planner-states'
import { QuickAddTask } from '@/components/planner/quick-add-task'
import { TaskItem } from '@/components/planner/task-item'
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { EmptyState } from '@/components/ui/empty-state'
import { Icon } from '@/components/ui/icon'
import { ListItem } from '@/components/ui/list-item'
import { PageActions } from '@/components/ui/page-actions'
import { PageHeader } from '@/components/ui/page-header'

import {
  useDeletePlannerFolder,
  usePlannerFolders,
  usePlannerNotesByFolder,
  usePlannerSpaceId,
  usePlannerTasksByFolder,
} from '@/hooks/use-planner'

import { childrenOf, folderPath } from '@/lib/planner/folder-tree'
import { todayIso } from '@/lib/planner/iso-date'
import { isCompleted } from '@/lib/planner/task-buckets'
import { routes } from '@/lib/routes'

const foldersCrumb = { label: 'Pastas', href: routes.frontend.admin.planner.folders }

/** Conteúdo de uma pasta; `none` mostra o que não está em pasta nenhuma. */
export default function PlannerFolderPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const isUnfiled = params.id === 'none'
  const folderId = isUnfiled ? null : params.id
  const today = todayIso()

  const { spaceId, isLoading: isSpaceLoading } = usePlannerSpaceId()
  const foldersQuery = usePlannerFolders(spaceId)
  const notesQuery = usePlannerNotesByFolder(spaceId, folderId)
  const tasksQuery = usePlannerTasksByFolder(spaceId, folderId)
  const deleteFolder = useDeletePlannerFolder()
  const { openTask, newTask, newNote, isCreatingNote } = usePlannerComposer()

  const [dialog, setDialog] = useState<'edit' | 'subfolder' | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const folders = foldersQuery.data ?? []
  const folder = folderId ? folders.find(item => item.id === folderId) : null
  const path = folderId ? folderPath(folders, folderId) : []
  const subfolders = folderId ? childrenOf(folders, folderId) : []

  const tasks = tasksQuery.data ?? []
  const { open, done } = useMemo(
    () => ({ open: tasks.filter(task => !isCompleted(task)), done: tasks.filter(isCompleted) }),
    [tasks],
  )
  const notes = notesQuery.data ?? []

  const title = isUnfiled ? 'Sem pasta' : (folder?.name ?? 'Pasta')
  const header = (
    <PageHeader
      variant="route"
      breadcrumb={[
        foldersCrumb,
        ...path.slice(0, -1).map(item => ({ label: item.name, href: routes.frontend.admin.planner.folder(item.id) })),
      ]}
      title={title}
      status={folder ? <SharedMark visibility={folder.visibility} /> : undefined}
      meta={
        folder ? (folder.visibility === 'shared' ? 'Compartilhada com o espaço' : 'Privada: só você vê') : undefined
      }
    />
  )

  if (!spaceId) {
    return (
      <>
        {header}
        {isSpaceLoading ? <PlannerListSkeleton /> : <PlannerNoSpace />}
      </>
    )
  }

  if (!isUnfiled && !foldersQuery.isLoading && !folder) {
    return (
      <>
        {header}
        <EmptyState
          bordered
          icon="folder"
          title="Pasta não encontrada"
          description="Ela pode ter sido excluída, estar em outro espaço ou ser privada de outra pessoa."
          action={<Button onClick={() => router.push(routes.frontend.admin.planner.folders)}>Ver pastas</Button>}
        />
      </>
    )
  }

  const canEdit = isUnfiled || !!folder?.canEdit
  const isLoading = foldersQuery.isLoading || notesQuery.isLoading || tasksQuery.isLoading

  return (
    <>
      {header}

      <PageActions
        actions={
          <>
            {folder?.canEdit && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <IconButton icon="more-horizontal" label={`Ações da pasta ${folder.name}`} variant="outline" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => setDialog('edit')}>
                    <Icon name="pencil" />
                    Editar pasta
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setDialog('subfolder')}>
                    <Icon name="plus" />
                    Nova subpasta
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => setConfirmDelete(true)}>
                    <Icon name="trash" />
                    Excluir pasta
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            {canEdit && (
              <Button icon="file-text" loading={isCreatingNote} onClick={() => newNote({ folderId })}>
                Nova nota
              </Button>
            )}
            {canEdit && (
              <Button variant="primary" icon="plus" onClick={() => newTask({ folderId })}>
                Nova tarefa
              </Button>
            )}
          </>
        }
      />

      {isLoading ? (
        <PlannerListSkeleton />
      ) : (
        <>
          {subfolders.length > 0 && (
            <PlannerSection title="Subpastas" count={subfolders.length}>
              {subfolders.map(child => (
                <ListItem
                  key={child.id}
                  href={routes.frontend.admin.planner.folder(child.id)}
                  icon="folder"
                  tone={child.visibility === 'shared' ? 'info' : 'muted'}
                  title={child.name}
                  right={<Icon name="chevron-right" size={16} className="text-muted-foreground" />}
                />
              ))}
            </PlannerSection>
          )}

          <PlannerSection title="Notas" count={notes.length}>
            {notes.length === 0 ? (
              <p className="text-muted-foreground px-2 py-3 text-sm">Nenhuma nota aqui ainda.</p>
            ) : (
              notes.map(note => <NoteListItem key={note.id} note={note} today={today} />)
            )}
          </PlannerSection>

          <PlannerSection title="Tarefas" count={open.length}>
            {canEdit && (
              <div className="px-2 pb-2">
                <QuickAddTask
                  spaceId={spaceId}
                  folderId={folderId}
                  visibility={folder?.visibility}
                  placeholder={isUnfiled ? 'Adicionar tarefa sem pasta' : `Adicionar tarefa em ${title}`}
                />
              </div>
            )}
            {open.length === 0 && done.length === 0 && (
              <p className="text-muted-foreground px-2 py-3 text-sm">Nenhuma tarefa aqui ainda.</p>
            )}
            {open.map(task => (
              <TaskItem key={task.id} task={task} today={today} onOpen={openTask} />
            ))}
            {done.length > 0 && (
              <>
                <p className="text-muted-foreground px-2 pt-3 pb-1 text-xs font-medium uppercase">
                  Concluídas nas últimas 2 semanas
                </p>
                {done.map(task => (
                  <TaskItem key={task.id} task={task} today={today} onOpen={openTask} />
                ))}
              </>
            )}
          </PlannerSection>
        </>
      )}

      {folder && (
        <FolderDialog
          open={dialog !== null}
          onOpenChange={open => !open && setDialog(null)}
          spaceId={spaceId}
          folder={dialog === 'edit' ? folder : null}
          parentId={dialog === 'subfolder' ? folder.id : undefined}
        />
      )}

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent destructive>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir a pasta {folder?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Subpastas, notas (com as imagens) e tarefas dentro dela que você pode editar também são excluídas. Itens
              privados de outras pessoas não somem: notas e tarefas vão para &quot;Sem pasta&quot; e subpastas para o
              início de Pastas. Não dá para desfazer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel />
            <AlertDialogAction
              onClick={() =>
                folder &&
                deleteFolder.mutate(
                  { id: folder.id, spaceId },
                  {
                    onSuccess: () =>
                      router.push(
                        folder.parentId
                          ? routes.frontend.admin.planner.folder(folder.parentId)
                          : routes.frontend.admin.planner.folders,
                      ),
                  },
                )
              }>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
