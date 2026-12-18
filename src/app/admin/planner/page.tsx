'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useMemo } from 'react'

import { NoteListItem } from '@/components/planner/note-list-item'
import { usePlannerComposer } from '@/components/planner/planner-composer'
import { PlannerSection } from '@/components/planner/planner-section'
import { PlannerListSkeleton, PlannerNoSpace } from '@/components/planner/planner-states'
import { QuickAddTask } from '@/components/planner/quick-add-task'
import { RoutineTodayCard } from '@/components/planner/routine-today-card'
import { TaskItem } from '@/components/planner/task-item'
import { QueryErrorCard } from '@/components/query-error-card'
import { Button, buttonVariants } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/date-picker'
import { EmptyState } from '@/components/ui/empty-state'
import { Icon } from '@/components/ui/icon'
import { PageActions } from '@/components/ui/page-actions'
import { PageHeader } from '@/components/ui/page-header'

import {
  type PlannerTaskItem,
  usePlannerFolders,
  usePlannerNotesByDate,
  usePlannerSpaceId,
  usePlannerTasksByDate,
} from '@/hooks/use-planner'

import {
  formatLong,
  formatShort,
  type IsoDate,
  isIsoDate,
  isoToLocalDate,
  localDateToIso,
  todayIso,
} from '@/lib/planner/iso-date'
import { dayBuckets } from '@/lib/planner/task-buckets'
import { routes } from '@/lib/routes'
import { cn } from '@/lib/utils'

const PAGE_TITLE = 'Planner'
const PAGE_DESCRIPTION = 'O que fazer em cada dia: tarefas, prazos e notas'

// `useSearchParams` exige Suspense para a rota continuar pré-renderizável.
export default function PlannerTodayPage() {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader title={PAGE_TITLE} description={PAGE_DESCRIPTION} />
          <PlannerListSkeleton />
        </>
      }>
      <PlannerToday />
    </Suspense>
  )
}

function PlannerToday() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const today = todayIso()
  const dateParam = searchParams.get('date')
  const day: IsoDate = isIsoDate(dateParam) ? dateParam : today
  const isToday = day === today

  const { spaceId, isLoading: isSpaceLoading } = usePlannerSpaceId()
  const tasksQuery = usePlannerTasksByDate(spaceId, day)
  const notesQuery = usePlannerNotesByDate(spaceId, day)
  const { data: folders = [] } = usePlannerFolders(spaceId)
  const { openTask, newTask, newNote, isCreatingNote } = usePlannerComposer()

  const folderNames = useMemo(() => new Map(folders.map(folder => [folder.id, folder.name])), [folders])
  const buckets = useMemo(() => dayBuckets(tasksQuery.data ?? [], day, today), [tasksQuery.data, day, today])

  function goTo(next: IsoDate) {
    const href = next === today ? routes.frontend.admin.planner.index : routes.frontend.admin.planner.day(next)
    router.replace(href, { scroll: false })
  }

  const header = (
    <PageHeader
      title={PAGE_TITLE}
      description={PAGE_DESCRIPTION}
      meta={isToday ? `Hoje · ${formatLong(day)}` : formatLong(day)}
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

  const renderTasks = (tasks: PlannerTaskItem[]) =>
    tasks.map(task => (
      <TaskItem
        key={task.id}
        task={task}
        today={today}
        day={day}
        folderName={task.folderId ? folderNames.get(task.folderId) : undefined}
        onOpen={openTask}
      />
    ))

  const notes = notesQuery.data ?? []
  const isLoading = tasksQuery.isLoading || notesQuery.isLoading
  const isEmpty =
    !isLoading &&
    notes.length === 0 &&
    buckets.overdue.length + buckets.planned.length + buckets.due.length + buckets.done.length === 0
  const dayLabel = isToday ? 'hoje' : formatShort(day, today)

  return (
    <>
      {header}

      <PageActions
        actions={
          <>
            <Link
              href={routes.frontend.admin.planner.settings}
              aria-label="Ajustes do Planner"
              title="Ajustes do Planner"
              className={cn(buttonVariants({ variant: 'ghost' }), 'w-control-md px-0')}>
              <Icon name="gear" size={20} />
            </Link>
            <Button icon="file-text" loading={isCreatingNote} onClick={() => newNote({ date: day })}>
              Nova nota
            </Button>
            <Button variant="primary" icon="plus" onClick={() => newTask({ doDate: day })}>
              Nova tarefa
            </Button>
          </>
        }>
        <DatePicker
          showNavigation
          date={isoToLocalDate(day)}
          onSelect={date => date && goTo(localDateToIso(date))}
          wrapperClassName="w-full sm:w-[340px]"
        />
        {!isToday && (
          <Button variant="ghost" onClick={() => goTo(today)}>
            Voltar para hoje
          </Button>
        )}
      </PageActions>

      <QuickAddTask spaceId={spaceId} doDate={day} placeholder={`Adicionar tarefa para ${dayLabel}`} />

      <RoutineTodayCard key={day} spaceId={spaceId} day={day} />

      {tasksQuery.isError && (
        <QueryErrorCard message="Não foi possível carregar as tarefas." onRetry={() => tasksQuery.refetch()} />
      )}

      {isLoading ? (
        <PlannerListSkeleton />
      ) : isEmpty ? (
        <EmptyState
          bordered
          icon="sun"
          title={isToday ? 'Dia livre por enquanto' : `Nada marcado para ${dayLabel}`}
          description='Adicione tarefas acima ou crie uma nota do dia. Tarefas com "Fazer em" neste dia aparecem aqui.'
        />
      ) : (
        <>
          {buckets.overdue.length > 0 && (
            <PlannerSection title="Atrasadas" count={buckets.overdue.length} tone="error">
              {renderTasks(buckets.overdue)}
            </PlannerSection>
          )}

          {buckets.planned.length > 0 && (
            <PlannerSection title={isToday ? 'Para hoje' : 'Para este dia'} count={buckets.planned.length}>
              {renderTasks(buckets.planned)}
            </PlannerSection>
          )}

          {buckets.due.length > 0 && (
            <PlannerSection title={isToday ? 'Vencem hoje' : 'Vencem neste dia'} count={buckets.due.length}>
              {renderTasks(buckets.due)}
            </PlannerSection>
          )}

          {notes.length > 0 && (
            <PlannerSection
              title="Notas do dia"
              count={notes.length}
              action={
                <Button variant="ghost" size="sm" icon="plus" onClick={() => newNote({ date: day })}>
                  Nota
                </Button>
              }>
              {notes.map(note => (
                <NoteListItem
                  key={note.id}
                  note={note}
                  today={today}
                  hideDate
                  folderName={note.folderId ? folderNames.get(note.folderId) : undefined}
                />
              ))}
            </PlannerSection>
          )}

          {buckets.done.length > 0 && (
            <PlannerSection title="Concluídas" count={buckets.done.length}>
              {renderTasks(buckets.done)}
            </PlannerSection>
          )}
        </>
      )}
    </>
  )
}
