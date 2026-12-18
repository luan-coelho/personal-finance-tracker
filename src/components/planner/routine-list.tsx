'use client'

import { Badge } from '@/components/ui/badge'

import type { PlannerRoutineEntry } from '@/hooks/use-planner'

import { weekdayLabels } from '@/lib/planner/planner-meta'
import { describeWeekdays, formatMinute } from '@/lib/planner/routine'
import { cn } from '@/lib/utils'

interface RoutineRowProps {
  item: PlannerRoutineEntry
  /** Está acontecendo agora. */
  isNow?: boolean
  /** Mostra em que dias o item vale (a tela da rotina). */
  showWeekdays?: boolean
  /** Abre a edição; sem ele a linha é só leitura. */
  onOpen?: (item: PlannerRoutineEntry) => void
}

/** Linha da rotina: horário à esquerda e o que fazer. */
export function RoutineRow({ item, isNow = false, showWeekdays = false, onOpen }: RoutineRowProps) {
  const className = cn(
    'flex min-h-11 w-full items-start gap-4 rounded-[12px] border-0 bg-transparent px-4 py-2.5 text-left',
    isNow && 'bg-primary-soft',
  )

  const content = (
    <>
      <span
        className={cn(
          'w-11 shrink-0 text-sm leading-5 font-medium tabular-nums',
          isNow ? 'text-primary-soft-fg' : 'text-muted-foreground',
        )}>
        {formatMinute(item.startMinute)}
        {item.endMinute !== null && (
          <span className="block text-xs leading-4 font-normal">
            <span className="sr-only">até </span>
            {formatMinute(item.endMinute)}
          </span>
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-foreground text-sm leading-5 font-medium break-words">{item.title}</span>
        {item.notes && (
          <span className="text-muted-foreground text-xs leading-4 break-words whitespace-pre-line">{item.notes}</span>
        )}
        {showWeekdays && (
          <span className="text-muted-foreground text-xs leading-4">
            {describeWeekdays(item.weekdays, weekdayLabels)}
          </span>
        )}
      </span>
      {isNow && <Badge tone="primary">Agora</Badge>}
    </>
  )

  if (!onOpen) {
    return (
      <div data-slot="routine-row" className={className}>
        {content}
      </div>
    )
  }

  return (
    <button
      type="button"
      data-slot="routine-row"
      onClick={() => onOpen(item)}
      className={cn(
        className,
        'focus-visible:shadow-focus-ring cursor-pointer transition-colors duration-120 outline-none',
        !isNow && 'hover:bg-accent',
      )}>
      {content}
    </button>
  )
}

interface RoutineListProps extends Omit<RoutineRowProps, 'item' | 'isNow'> {
  /** Itens do dia, já em ordem. */
  items: PlannerRoutineEntry[]
  /** Itens de agora (`routineNow`) e o minuto, só quando o dia da lista é hoje. */
  now?: { current: PlannerRoutineEntry[]; minute: number }
}

/** O dia inteiro da rotina. */
export function RoutineList({ items, now, ...rowProps }: RoutineListProps) {
  return items.map(item => (
    <RoutineRow
      key={item.id}
      item={item}
      // O mesmo item pode estar valendo desde a noite de ontem e voltar hoje à noite: só destaca o de hoje.
      isNow={!!now && item.startMinute <= now.minute && now.current.some(current => current.id === item.id)}
      {...rowProps}
    />
  ))
}
