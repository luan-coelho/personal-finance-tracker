'use client'

import { useMemo, useState } from 'react'

import { PlannerSection } from '@/components/planner/planner-section'
import { PlannerListSkeleton, PlannerNoSpace } from '@/components/planner/planner-states'
import { RoutineCopyDialog } from '@/components/planner/routine-copy-dialog'
import { RoutineItemSheet } from '@/components/planner/routine-item-sheet'
import { RoutineList } from '@/components/planner/routine-list'
import { RoutineVisibilityDialog } from '@/components/planner/routine-visibility-dialog'
import { QueryErrorCard } from '@/components/query-error-card'
import { Button, IconButton } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { PageActions } from '@/components/ui/page-actions'
import { PageHeader } from '@/components/ui/page-header'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

import { useNowMinute } from '@/hooks/use-now-minute'
import { type PlannerRoutineEntry, usePlannerRoutines, usePlannerSpaceId } from '@/hooks/use-planner'

import { weekday as weekdayOf } from '@/lib/planner/iso-date'
import { weekdayLabels } from '@/lib/planner/planner-meta'
import { itemsForWeekday, routineNow, weekdayNames } from '@/lib/planner/routine'

const PAGE_TITLE = 'Rotina'
const PAGE_DESCRIPTION = 'Os horários de cada dia da sua semana'

/** Valor do seletor para a própria rotina, que pode ainda não existir no banco. */
const OWN = 'own'

const NO_ITEMS: PlannerRoutineEntry[] = []

export default function PlannerRoutinePage() {
  const { spaceId, isLoading: isSpaceLoading } = usePlannerSpaceId()

  return (
    <>
      <PageHeader title={PAGE_TITLE} description={PAGE_DESCRIPTION} />
      {spaceId ? (
        <RoutineWeek key={spaceId} spaceId={spaceId} />
      ) : isSpaceLoading ? (
        <PlannerListSkeleton />
      ) : (
        <PlannerNoSpace />
      )}
    </>
  )
}

function RoutineWeek({ spaceId }: { spaceId: string }) {
  const { today, minute } = useNowMinute()
  const todayWeekday = weekdayOf(today)
  const routinesQuery = usePlannerRoutines(spaceId)
  const routines = routinesQuery.data ?? []

  // Sem escolha, acompanha o dia de hoje (inclusive depois da meia-noite).
  const [chosenDay, setChosenDay] = useState<number | null>(null)
  const [chosenRoutine, setChosenRoutine] = useState(OWN)
  const [editing, setEditing] = useState<{ item: PlannerRoutineEntry | null } | null>(null)
  const [isCopying, setIsCopying] = useState(false)
  const [isSharing, setIsSharing] = useState(false)

  const day = chosenDay ?? todayWeekday
  const own = routines.find(routine => routine.canEdit)
  const shared = routines.filter(routine => !routine.canEdit)
  // A rotina de outra pessoa pode deixar de ser compartilhada com a tela aberta: volta para a própria.
  const other = shared.find(routine => routine.id === chosenRoutine)
  const items = (other ?? own)?.items ?? NO_ITEMS
  const readOnly = !!other

  const dayItems = useMemo(() => itemsForWeekday(items, day), [items, day])
  const now = useMemo(
    () => (day === todayWeekday ? { current: routineNow(items, day, minute).current, minute } : undefined),
    [items, day, todayWeekday, minute],
  )

  if (routinesQuery.isError && !routinesQuery.data) {
    return <QueryErrorCard message="Não foi possível carregar a rotina." onRetry={() => routinesQuery.refetch()} />
  }
  if (routinesQuery.isLoading) return <PlannerListSkeleton rows={8} />

  const newItem = () => setEditing({ item: null })

  function openCopy() {
    setIsCopying(true)
    // Copiar substitui dias: o aviso do diálogo não pode depender do cache (outro aparelho pode ter mudado).
    routinesQuery.refetch()
  }

  return (
    <>
      <PageActions
        actions={
          !readOnly && (
            <>
              <IconButton
                variant="ghost"
                icon={own?.visibility === 'shared' ? 'users' : 'lock'}
                label="Quem pode ver"
                onClick={() => setIsSharing(true)}
              />
              <Button icon="copy" disabled={items.length === 0} onClick={openCopy}>
                Copiar dia
              </Button>
              <Button variant="primary" icon="plus" onClick={newItem}>
                Novo item
              </Button>
            </>
          )
        }>
        {shared.length > 0 && (
          <Select value={other?.id ?? OWN} onValueChange={setChosenRoutine}>
            <SelectTrigger aria-label="De quem é a rotina" className="w-full sm:w-[260px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={OWN}>Minha rotina</SelectItem>
              {shared.map(routine => (
                <SelectItem key={routine.id} value={routine.id}>
                  Rotina de {routine.ownerName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </PageActions>

      <ToggleGroup
        type="single"
        value={String(day)}
        onValueChange={value => setChosenDay(Number(value))}
        aria-label="Dia da semana"
        fullWidth>
        {weekdayLabels.map((label, index) => (
          <ToggleGroupItem
            key={label}
            value={String(index)}
            aria-label={index === todayWeekday ? `${weekdayNames[index]}, hoje` : weekdayNames[index]}
            className="px-1 capitalize">
            {label}
            {index === todayWeekday && <span aria-hidden className="bg-primary size-1.5 shrink-0 rounded-full" />}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      {dayItems.length > 0 ? (
        <PlannerSection
          title={day === todayWeekday ? `${weekdayNames[day]} · hoje` : weekdayNames[day]}
          count={dayItems.length}>
          <RoutineList
            items={dayItems}
            now={now}
            showWeekdays={!readOnly}
            onOpen={readOnly ? undefined : item => setEditing({ item })}
          />
        </PlannerSection>
      ) : (
        <EmptyState
          bordered
          icon="clock"
          title={`Nada na rotina de ${weekdayNames[day].toLowerCase()}`}
          description={
            readOnly ? undefined : 'Adicione os horários do dia. Um item pode valer para vários dias da semana.'
          }
          action={
            !readOnly && (
              <>
                {items.length > 0 && (
                  <Button icon="copy" onClick={openCopy}>
                    Copiar de outro dia
                  </Button>
                )}
                <Button variant="primary" icon="plus" onClick={newItem}>
                  Novo item
                </Button>
              </>
            )
          }
        />
      )}

      <RoutineItemSheet
        open={editing !== null}
        onOpenChange={open => !open && setEditing(null)}
        spaceId={spaceId}
        weekday={day}
        item={editing?.item}
      />
      <RoutineCopyDialog
        open={isCopying}
        onOpenChange={setIsCopying}
        spaceId={spaceId}
        weekday={day}
        items={own?.items ?? NO_ITEMS}
      />
      <RoutineVisibilityDialog
        open={isSharing}
        onOpenChange={setIsSharing}
        spaceId={spaceId}
        visibility={own?.visibility ?? 'private'}
      />
    </>
  )
}
