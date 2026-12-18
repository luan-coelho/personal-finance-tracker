'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'

import { CycleAlertList, PeakSuggestion } from '@/components/cycle/cycle-alerts'
import { CycleChartGrid } from '@/components/cycle/cycle-chart-grid'
import { CycleDayCard } from '@/components/cycle/cycle-day-card'
import { CycleDisclaimer } from '@/components/cycle/cycle-disclaimer'
import { CycleSetup } from '@/components/cycle/cycle-setup'
import { CycleSkeleton } from '@/components/cycle/cycle-skeleton'
import { useObservationComposer } from '@/components/cycle/observation-composer'
import { QueryErrorCard } from '@/components/query-error-card'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/ui/page-header'

import { findCycleForDate, useCreateCycle, useCycleData, useUpdateCycle } from '@/hooks/use-cycle'

import { formatIsoShort, todayIso } from '@/lib/cycle/cycle-format'
import { readDismissedPeak, writeDismissedPeak } from '@/lib/cycle/peak-dismissal'
import { evaluateCycle } from '@/lib/cycle/rules'
import { routes } from '@/lib/routes'
import { cn } from '@/lib/utils'

const PAGE_TITLE = 'Ciclo'
const PAGE_DESCRIPTION = 'Observações do Método de Ovulação Billings'
const RECENT_DAYS = 7

export default function CycleTodayPage() {
  const { chart, cycles, observations, isLoading, isError, refetch } = useCycleData()
  const { openObservation } = useObservationComposer()
  const updateCycle = useUpdateCycle()
  const createCycle = useCreateCycle()
  const today = todayIso()

  const cycle = findCycleForDate(cycles, today)
  const evaluation = useMemo(
    () => (cycle ? evaluateCycle({ cycle, observations, today }) : null),
    [cycle, observations, today],
  )

  const [dismissedPeak, setDismissedPeak] = useState<string | null>(null)
  useEffect(() => {
    setDismissedPeak(cycle ? readDismissedPeak(cycle.id) : null)
  }, [cycle])

  if (isLoading) {
    return (
      <>
        <PageHeader title={PAGE_TITLE} description={PAGE_DESCRIPTION} />
        <CycleSkeleton />
      </>
    )
  }

  if (isError) {
    return (
      <>
        <PageHeader title={PAGE_TITLE} description={PAGE_DESCRIPTION} />
        <QueryErrorCard message="Não foi possível carregar o ciclo." onRetry={refetch} />
      </>
    )
  }

  if (!chart) {
    return (
      <>
        <PageHeader title={PAGE_TITLE} description={PAGE_DESCRIPTION} />
        <CycleSetup />
      </>
    )
  }

  if (!cycle || !evaluation) {
    return (
      <>
        <PageHeader title={PAGE_TITLE} description={PAGE_DESCRIPTION} />
        <EmptyState
          bordered
          icon="droplet"
          title="Nenhum ciclo em andamento"
          description="Comece anotando o 1º dia da última menstruação: o ciclo começa nesse dia."
          action={
            <Button variant="primary" icon="plus" onClick={() => openObservation()}>
              Anotar 1º dia da menstruação
            </Button>
          }
        />
        <CycleDisclaimer />
      </>
    )
  }

  const activeCycle = cycle
  const todayEvaluation = evaluation.days.at(-1)
  const probablePeak = evaluation.probablePeakDate
  const showPeakSuggestion = !!probablePeak && !evaluation.effectivePeakDate && dismissedPeak !== probablePeak
  const recentDays = evaluation.days.slice(-RECENT_DAYS)

  function handleConfirmPeak() {
    if (!probablePeak) return
    updateCycle.mutate({ id: activeCycle.id, data: { peakDate: probablePeak } })
  }

  function handleDismissPeak() {
    if (!probablePeak) return
    writeDismissedPeak(activeCycle.id, probablePeak)
    setDismissedPeak(probablePeak)
  }

  return (
    <>
      <PageHeader
        title={PAGE_TITLE}
        description={PAGE_DESCRIPTION}
        meta={`Ciclo desde ${formatIsoShort(activeCycle.startDate)} · ${evaluation.days.length}º dia`}
      />

      {todayEvaluation && (
        <CycleDayCard
          day={todayEvaluation}
          intention={activeCycle.intention}
          isToday
          onRecord={() => openObservation(today)}
        />
      )}

      {showPeakSuggestion && probablePeak && (
        <PeakSuggestion
          probablePeakDate={probablePeak}
          today={today}
          isSaving={updateCycle.isPending}
          onConfirm={handleConfirmPeak}
          onDismiss={handleDismissPeak}
        />
      )}

      <CycleAlertList
        alerts={evaluation.alerts}
        isSaving={updateCycle.isPending || createCycle.isPending}
        onRecord={openObservation}
        onRemovePeak={() => updateCycle.mutate({ id: activeCycle.id, data: { peakDate: null } })}
        onStartCycle={date => createCycle.mutate({ startDate: date })}
      />

      <Card>
        <CardHeader>
          <CardTitle>Últimos dias</CardTitle>
          <CardAction>
            <Link
              href={routes.frontend.admin.cycle.chart}
              className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}>
              Ver gráfico
            </Link>
          </CardAction>
        </CardHeader>
        <CardContent>
          <CycleChartGrid days={recentDays} today={today} onSelectDay={openObservation} />
        </CardContent>
      </Card>

      <CycleDisclaimer />
    </>
  )
}
