'use client'

import { useDeferredValue, useMemo, useState } from 'react'

import { NoteListItem } from '@/components/planner/note-list-item'
import { usePlannerComposer } from '@/components/planner/planner-composer'
import { PlannerSection } from '@/components/planner/planner-section'
import { PlannerListSkeleton, PlannerNoSpace } from '@/components/planner/planner-states'
import { TaskItem } from '@/components/planner/task-item'
import { QueryErrorCard } from '@/components/query-error-card'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'

import { usePlannerFolders, usePlannerSearch, usePlannerSpaceId } from '@/hooks/use-planner'

import { todayIso } from '@/lib/planner/iso-date'

const PAGE_TITLE = 'Busca'
const PAGE_DESCRIPTION = 'Encontre notas e tarefas de todas as pastas'

export default function PlannerSearchPage() {
  const today = todayIso()
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const { spaceId, isLoading: isSpaceLoading } = usePlannerSpaceId()
  const searchQuery = usePlannerSearch(spaceId, deferredQuery)
  const { data: folders = [] } = usePlannerFolders(spaceId)
  const { openTask } = usePlannerComposer()

  const folderNames = useMemo(() => new Map(folders.map(folder => [folder.id, folder.name])), [folders])
  const header = <PageHeader title={PAGE_TITLE} description={PAGE_DESCRIPTION} />

  if (!spaceId) {
    return (
      <>
        {header}
        {isSpaceLoading ? <PlannerListSkeleton /> : <PlannerNoSpace />}
      </>
    )
  }

  const notes = searchQuery.data?.notes ?? []
  const tasks = searchQuery.data?.tasks ?? []
  const hasQuery = deferredQuery.trim().length >= 2

  return (
    <>
      {header}

      <Input
        icon="search"
        type="search"
        value={query}
        onChange={event => setQuery(event.target.value)}
        placeholder="Buscar em notas e tarefas"
        aria-label="Buscar em notas e tarefas"
        autoFocus
        enterKeyHint="search"
      />

      {searchQuery.isError && (
        <QueryErrorCard message="Não foi possível buscar agora." onRetry={() => searchQuery.refetch()} />
      )}

      {!hasQuery ? (
        <EmptyState
          bordered
          icon="search"
          title="O que você procura?"
          description="Digite ao menos 2 letras. Acentos não importam: “reuniao” acha “Reunião”."
        />
      ) : searchQuery.isLoading ? (
        <PlannerListSkeleton />
      ) : notes.length === 0 && tasks.length === 0 ? (
        <EmptyState bordered icon="search" title="Nada encontrado" description="Tente outra palavra." />
      ) : (
        <>
          {notes.length > 0 && (
            <PlannerSection title="Notas" count={notes.length}>
              {notes.map(note => (
                <NoteListItem
                  key={note.id}
                  note={note}
                  today={today}
                  folderName={note.folderId ? folderNames.get(note.folderId) : undefined}
                />
              ))}
            </PlannerSection>
          )}
          {tasks.length > 0 && (
            <PlannerSection title="Tarefas" count={tasks.length}>
              {tasks.map(task => (
                <TaskItem
                  key={task.id}
                  task={task}
                  today={today}
                  folderName={task.folderId ? folderNames.get(task.folderId) : undefined}
                  onOpen={openTask}
                />
              ))}
            </PlannerSection>
          )}
        </>
      )}
    </>
  )
}
