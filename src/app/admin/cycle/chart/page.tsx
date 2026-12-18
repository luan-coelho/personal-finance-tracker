'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'

import { CycleChartGrid } from '@/components/cycle/cycle-chart-grid'
import { CycleDisclaimer } from '@/components/cycle/cycle-disclaimer'
import { CycleSkeleton } from '@/components/cycle/cycle-skeleton'
import { CycleStampLegend } from '@/components/cycle/cycle-stamp'
import { useObservationComposer } from '@/components/cycle/observation-composer'
import { QueryErrorCard } from '@/components/query-error-card'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants, IconButton } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/ui/page-header'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

import { useCycleData, useUpdateCycle } from '@/hooks/use-cycle'

import { formatIsoDate, formatIsoShort, todayIso } from '@/lib/cycle/cycle-format'
import { bipTypeMeta, type CycleIntention, cycleIntentionMeta, cycleIntentions } from '@/lib/cycle/cycle-meta'
import { addDays, evaluateCycle } from '@/lib/cycle/rules'
import { routes } from '@/lib/routes'
import { cn } from '@/lib/utils'

const PAGE_TITLE = 'Gráfico'
const PAGE_DESCRIPTION = 'O ciclo dia a dia, com os selos do método'

export default function CycleChartPage() {
  const { chart, cycles, observations, isLoading, isError, refetch } = useCycleData()
  const { openObservation } = useObservationComposer()
  const updateCycle = useUpdateCycle()
  const today = todayIso()

  // 0 = ciclo mais recente; os botões andam para os anteriores.
  const [index, setIndex] = useState(0)

  // `?cycle=<id>` (vindo do histórico) abre aquele ciclo.
  const appliedCycleParam = useRef(false)
  useEffect(() => {
    if (appliedCycleParam.current || cycles.length === 0) return
    appliedCycleParam.current = true
    const cycleId = new URLSearchParams(window.location.search).get('cycle')
    const found = cycleId ? cycles.findIndex(item => item.id === cycleId) : -1
    if (found >= 0) setIndex(found)
  }, [cycles])
  const cycle = cycles[Math.min(index, Math.max(cycles.length - 1, 0))]
  const evaluation = useMemo(
    () => (cycle ? evaluateCycle({ cycle, observations, today }) : null),
    [cycle, observations, today],
  )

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
        <QueryErrorCard message="Não foi possível carregar o gráfico." onRetry={refetch} />
      </>
    )
  }

  if (!chart || !cycle || !evaluation) {
    return (
      <>
        <PageHeader title={PAGE_TITLE} description={PAGE_DESCRIPTION} />
        <EmptyState
          bordered
          icon="grid"
          title="Nenhum ciclo ainda"
          description="O gráfico aparece depois que você anotar o 1º dia da menstruação."
          action={
            chart ? (
              <Button variant="primary" icon="plus" onClick={() => openObservation()}>
                Anotar observação
              </Button>
            ) : undefined
          }
        />
      </>
    )
  }

  const selectedCycle = cycle
  const isCurrent = !selectedCycle.nextStartDate
  const lastDay = selectedCycle.nextStartDate ? addDays(selectedCycle.nextStartDate, -1) : today
  const peakDay = evaluation.days.find(day => day.isPeak)
  const probablePeak = evaluation.probablePeakDate
  const canConfirmProbable = !!probablePeak && probablePeak !== selectedCycle.peakDate

  function handleIntentionChange(value: string) {
    updateCycle.mutate({ id: selectedCycle.id, data: { intention: value as CycleIntention } })
  }

  return (
    <>
      <PageHeader
        title={PAGE_TITLE}
        description={PAGE_DESCRIPTION}
        meta={`${cycles.length} ${cycles.length === 1 ? 'ciclo anotado' : 'ciclos anotados'}`}
      />

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <IconButton
              icon="chevron-left"
              label="Ciclo anterior"
              variant="outline"
              disabled={index >= cycles.length - 1}
              onClick={() => setIndex(current => current + 1)}
            />
            <div className="flex min-w-0 flex-col items-center text-center">
              <CardTitle>
                {formatIsoShort(selectedCycle.startDate)} a {isCurrent ? 'hoje' : formatIsoShort(lastDay)}
              </CardTitle>
              <CardDescription className="flex items-center gap-2">
                {evaluation.days.length} {evaluation.days.length === 1 ? 'dia' : 'dias'}
                {isCurrent && (
                  <Badge tone="primary" dot>
                    Em andamento
                  </Badge>
                )}
              </CardDescription>
            </div>
            <IconButton
              icon="chevron-right"
              label="Próximo ciclo"
              variant="outline"
              disabled={index === 0}
              onClick={() => setIndex(current => current - 1)}
            />
          </div>
        </CardHeader>
        <CardContent>
          <CycleChartGrid days={evaluation.days} today={today} onSelectDay={openObservation} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Resumo do ciclo</CardTitle>
          <CardDescription>Começou em {formatIsoDate(selectedCycle.startDate)}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <dl className="m-0 grid gap-4 text-sm sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <dt className="text-muted-foreground text-xs">Ápice</dt>
              <dd className="m-0 flex flex-wrap items-center gap-2 font-medium">
                {peakDay
                  ? `${formatIsoDate(peakDay.date)} (${peakDay.cycleDay}º dia)`
                  : selectedCycle.peakDate
                    ? `${formatIsoDate(selectedCycle.peakDate)}: sem efeito, a sensação escorregadia voltou`
                    : 'Ainda não confirmado'}
              </dd>
              <div className="flex flex-wrap gap-2 pt-1">
                {canConfirmProbable && probablePeak && (
                  <Button
                    size="sm"
                    loading={updateCycle.isPending}
                    onClick={() => updateCycle.mutate({ id: selectedCycle.id, data: { peakDate: probablePeak } })}>
                    Confirmar Ápice em {formatIsoShort(probablePeak)}
                  </Button>
                )}
                {selectedCycle.peakDate && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={updateCycle.isPending}
                    onClick={() => updateCycle.mutate({ id: selectedCycle.id, data: { peakDate: null } })}>
                    Remover Ápice
                  </Button>
                )}
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-muted-foreground text-xs">PBI do ciclo</dt>
              <dd className="m-0 font-medium">{bipTypeMeta[selectedCycle.bipType].label}</dd>
              {selectedCycle.bipDescription && (
                <dd className="text-muted-foreground m-0">{selectedCycle.bipDescription}</dd>
              )}
            </div>
          </dl>

          <div className="flex flex-col gap-2">
            <span id="cycle-intention-label" className="text-sm font-medium">
              Intenção neste ciclo
            </span>
            <ToggleGroup
              type="single"
              aria-labelledby="cycle-intention-label"
              value={selectedCycle.intention}
              disabled={updateCycle.isPending}
              onValueChange={handleIntentionChange}>
              {cycleIntentions.map(intention => (
                <ToggleGroupItem key={intention} value={intention}>
                  {cycleIntentionMeta[intention].label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        </CardContent>
      </Card>

      <Link
        href={routes.frontend.admin.cycle.print(selectedCycle.id)}
        className={cn(buttonVariants({ variant: 'outline' }), 'self-start')}>
        Imprimir ou salvar PDF para a instrutora
      </Link>

      <Card>
        <CardHeader>
          <CardTitle>Legenda</CardTitle>
        </CardHeader>
        <CardContent>
          <CycleStampLegend />
        </CardContent>
      </Card>

      <CycleDisclaimer />
    </>
  )
}
