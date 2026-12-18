'use client'

import { useMemo } from 'react'

import { usePlannerComposer } from '@/components/planner/planner-composer'
import { PlannerSection } from '@/components/planner/planner-section'
import { PlannerListSkeleton, PlannerNoSpace } from '@/components/planner/planner-states'
import { QuickAddTask } from '@/components/planner/quick-add-task'
import { TaskItem } from '@/components/planner/task-item'
import { QueryErrorCard } from '@/components/query-error-card'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { PageActions } from '@/components/ui/page-actions'
import { PageHeader } from '@/components/ui/page-header'

import { usePlannerFolders, usePlannerOpenTasks, usePlannerSpaceId } from '@/hooks/use-planner'

import { todayIso } from '@/lib/planner/iso-date'
import { isOverdue, upcomingGroups } from '@/lib/planner/task-buckets'

const PAGE_TITLE = 'Próximos'
const PAGE_DESCRIPTION = 'Tarefas com data daqui para frente, dos próximos dias aos próximos anos'

export default function PlannerUpcomingPage() {
  const today = todayIso()
  const { spaceId, isLoading: isSpaceLoading } = usePlannerSpaceId()
  const tasksQuery = usePlannerOpenTasks(spaceId)
  const { data: folders = [] } = usePlannerFolders(spaceId)
  const { openTask, newTask } = usePlannerComposer()

  const folderNames = useMemo(() => new Map(folders.map(folder => [folder.id, folder.name])), [folders])
  const tasks = tasksQuery.data ?? []
  const { groups, someday } = useMemo(() => upcomingGroups(tasks, today), [tasks, today])
  const overdueCount = tasks.filter(task => isOverdue(task, today)).length

  const header = <PageHeader title={PAGE_TITLE} description={PAGE_DESCRIPTION} />

  if (!spaceId) {
    return (
      <>
        {header}
        {isSpaceLoading ? <PlannerListSkeleton /> : <PlannerNoSpace />}
      </>
    )
  }

  return (
    <>
      {header}

      <PageActions
        actions={
          <Button variant="primary" icon="plus" onClick={() => newTask()}>
            Nova tarefa
          </Button>
        }
      />

      <QuickAddTask spaceId={spaceId} placeholder="Anotar para algum dia" />

      {tasksQuery.isError && (
        <QueryErrorCard message="Não foi possível carregar as tarefas." onRetry={() => tasksQuery.refetch()} />
      )}

      {tasksQuery.isLoading ? (
        <PlannerListSkeleton />
      ) : groups.length === 0 && someday.length === 0 ? (
        <EmptyState
          bordered
          icon="calendar"
          title="Nada pela frente"
          description='Dê um "Fazer em" ou um prazo às tarefas para planejar dias, meses ou anos à frente.'
        />
      ) : (
        <>
          {groups.map(group => (
            <PlannerSection key={group.key} title={group.label} count={group.tasks.length}>
              {group.tasks.map(task => (
                <TaskItem
                  key={task.id}
                  task={task}
                  today={today}
                  folderName={task.folderId ? folderNames.get(task.folderId) : undefined}
                  onOpen={openTask}
                />
              ))}
            </PlannerSection>
          ))}

          {someday.length > 0 && (
            <PlannerSection title="Algum dia" count={someday.length}>
              {someday.map(task => (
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

      {overdueCount > 0 && (
        <p className="text-muted-foreground text-sm">
          {overdueCount === 1 ? '1 tarefa atrasada aparece' : `${overdueCount} tarefas atrasadas aparecem`} em Hoje.
        </p>
      )}
    </>
  )
}
