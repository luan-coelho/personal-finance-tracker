'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'

import { PlannerSection } from '@/components/planner/planner-section'
import { RoutineList, RoutineRow } from '@/components/planner/routine-list'
import { Button, buttonVariants } from '@/components/ui/button'

import { useNowMinute } from '@/hooks/use-now-minute'
import { type PlannerRoutineEntry, usePlannerRoutines } from '@/hooks/use-planner'

import { type IsoDate, weekday as weekdayOf } from '@/lib/planner/iso-date'
import { formatMinute, itemsForWeekday, routineNow } from '@/lib/planner/routine'
import { routes } from '@/lib/routes'

/** Quantos itens seguintes aparecem no resumo de hoje. */
const NEXT_COUNT = 2

const NO_ITEMS: PlannerRoutineEntry[] = []

/**
 * A própria rotina na tela do dia. Hoje mostra o que é agora e o que vem em seguida; em outra data
 * vem recolhida. Sem rotina no dia, não aparece.
 */
export function RoutineTodayCard({ spaceId, day }: { spaceId: string; day: IsoDate }) {
  const { today, minute } = useNowMinute()
  const { data: routines } = usePlannerRoutines(spaceId)
  const [isExpanded, setIsExpanded] = useState(false)

  const items = routines?.find(routine => routine.canEdit)?.items ?? NO_ITEMS
  const weekday = weekdayOf(day)
  const isToday = day === today
  const dayItems = useMemo(() => itemsForWeekday(items, weekday), [items, weekday])
  const { current, next } = useMemo(() => routineNow(items, weekday, minute), [items, weekday, minute])

  if (dayItems.length === 0 && !(isToday && current.length > 0)) return null

  const upcoming = next.slice(0, NEXT_COUNT)
  const freeLabel = next.length > 0 ? `Livre até ${formatMinute(next[0].startMinute)}` : 'Nada mais na rotina de hoje'

  return (
    <PlannerSection
      title="Rotina"
      count={dayItems.length || undefined}
      action={
        <div className="flex items-center gap-1">
          {dayItems.length > 0 && (
            <Button variant="ghost" size="sm" aria-expanded={isExpanded} onClick={() => setIsExpanded(open => !open)}>
              {isExpanded ? 'Recolher' : 'Ver dia inteiro'}
            </Button>
          )}
          <Link
            href={routes.frontend.admin.planner.routine}
            className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
            Abrir
          </Link>
        </div>
      }>
      {isExpanded ? (
        <RoutineList items={dayItems} now={isToday ? { current, minute } : undefined} />
      ) : isToday ? (
        <>
          {current.length === 0 && <p className="text-muted-foreground px-4 py-2.5 text-sm">{freeLabel}</p>}
          {current.map(item => (
            <RoutineRow key={`now-${item.id}`} item={item} isNow />
          ))}
          {upcoming.map(item => (
            <RoutineRow key={`next-${item.id}`} item={item} />
          ))}
        </>
      ) : (
        <p className="text-muted-foreground px-4 py-2.5 text-sm">
          {`Começa às ${formatMinute(dayItems[0].startMinute)} com ${dayItems[0].title}`}
        </p>
      )}
    </PlannerSection>
  )
}
