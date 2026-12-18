'use client'

import type * as React from 'react'

import { SharedMark } from '@/components/planner/visibility-field'
import { Checkbox } from '@/components/ui/checkbox'
import { Icon, type IconName } from '@/components/ui/icon'

import { type PlannerTaskItem, useTogglePlannerTask } from '@/hooks/use-planner'

import { formatShort, type IsoDate, relativeDayLabel } from '@/lib/planner/iso-date'
import { describeRecurrence } from '@/lib/planner/planner-meta'
import { cn } from '@/lib/utils'

interface TaskItemProps {
  task: PlannerTaskItem
  today: IsoDate
  /** Dia da tela: o "Fazer em" igual a ele não precisa aparecer. */
  day?: IsoDate
  /** Nome da pasta, quando a lista mistura pastas. */
  folderName?: string
  onOpen: (task: PlannerTaskItem) => void
}

function Meta({ icon, tone, children }: { icon: IconName; tone?: 'error' | 'warning'; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1',
        tone === 'error' && 'text-error-text',
        tone === 'warning' && 'text-warning-text',
      )}>
      <Icon name={icon} size={12} />
      {children}
    </span>
  )
}

/** Linha de tarefa: caixa para concluir e o resto abre a edição. */
export function TaskItem({ task, today, day, folderName, onOpen }: TaskItemProps) {
  const toggle = useTogglePlannerTask()
  const completed = !!task.completedOn

  const doLate = !completed && !!task.doDate && task.doDate < today
  const dueLate = !completed && !!task.dueDate && task.dueDate < today
  const dueToday = !completed && task.dueDate === today

  const meta: React.ReactNode[] = []
  if (task.doDate && task.doDate !== day) {
    meta.push(
      <Meta key="do" icon="calendar" tone={doLate ? 'warning' : undefined}>
        {doLate ? `Desde ${formatShort(task.doDate, today)}` : relativeDayLabel(task.doDate, today)}
      </Meta>,
    )
  }
  if (task.dueDate) {
    meta.push(
      <Meta key="due" icon="flag" tone={dueLate ? 'error' : dueToday ? 'warning' : undefined}>
        {dueLate ? `Venceu ${formatShort(task.dueDate, today)}` : `Prazo ${relativeDayLabel(task.dueDate, today)}`}
      </Meta>,
    )
  }
  if (task.recurrence) {
    meta.push(
      <Meta key="repeat" icon="repeat">
        {describeRecurrence(task.recurrence)}
      </Meta>,
    )
  }
  if (folderName) {
    meta.push(
      <Meta key="folder" icon="folder">
        {folderName}
      </Meta>,
    )
  }

  return (
    <div
      data-slot="planner-task"
      className="hover:bg-accent flex min-h-14 items-start gap-3 rounded-[12px] px-4 py-2.5 transition-colors duration-120">
      <Checkbox
        className="mt-0.5"
        checked={completed}
        disabled={!task.canEdit}
        aria-label={completed ? `Reabrir ${task.title}` : `Concluir ${task.title}`}
        onCheckedChange={checked => toggle.mutate({ task, completed: checked === true })}
      />
      <button
        type="button"
        onClick={() => onOpen(task)}
        className="focus-visible:shadow-focus-ring -my-1 flex min-w-0 flex-1 cursor-pointer flex-col gap-0.5 rounded-sm border-0 bg-transparent py-1 text-left outline-none">
        <span
          className={cn(
            'text-foreground text-sm leading-5 font-medium break-words',
            completed && 'text-muted-foreground line-through',
          )}>
          {task.title}
        </span>
        {(meta.length > 0 || task.notes) && (
          <span className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs leading-4">
            {meta}
            {task.notes && <Icon name="file-text" size={12} label="Tem notas" />}
          </span>
        )}
      </button>
      <SharedMark visibility={task.visibility} className="mt-0.5" />
    </div>
  )
}
