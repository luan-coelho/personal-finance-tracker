'use client'

import Link from 'next/link'
import { useMemo } from 'react'

import type { CycleWithBounds } from '@/app/db/schemas/cycle-schema'

import { CycleDisclaimer } from '@/components/cycle/cycle-disclaimer'
import { CycleSkeleton } from '@/components/cycle/cycle-skeleton'
import { QueryErrorCard } from '@/components/query-error-card'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/ui/page-header'

import { useCycleData, useDeleteCycle } from '@/hooks/use-cycle'

import { formatIsoDate, formatIsoShort, todayIso } from '@/lib/cycle/cycle-format'
import { type CycleSummary, describeHistory, summarizeCycle } from '@/lib/cycle/cycle-summary'
import { addDays } from '@/lib/cycle/rules'
import { routes } from '@/lib/routes'
import { cn } from '@/lib/utils'

const PAGE_TITLE = 'Ciclos'
const PAGE_DESCRIPTION = 'O que cada ciclo mostrou, sem previsões'

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`
}

interface CycleHistoryCardProps {
  cycle: CycleWithBounds
  summary: CycleSummary
}

function CycleHistoryCard({ cycle, summary }: CycleHistoryCardProps) {
  const deleteCycle = useDeleteCycle()
  const lastDay = cycle.nextStartDate ? addDays(cycle.nextStartDate, -1) : null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          {formatIsoShort(cycle.startDate)} a {lastDay ? formatIsoShort(lastDay) : 'hoje'}
          {summary.isCurrent && (
            <Badge tone="primary" dot>
              Em andamento
            </Badge>
          )}
        </CardTitle>
        <CardDescription>
          {plural(summary.length, 'dia', 'dias')}
          {summary.isCurrent ? ' até agora' : ''}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-muted-foreground text-xs">Ápice</dt>
            <dd className="m-0 font-medium">
              {summary.peakCycleDay ? `${summary.peakCycleDay}º dia` : 'Não confirmado'}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-xs">Antes do Ápice</dt>
            <dd className="m-0 font-medium">
              {summary.prePeakDays !== null ? plural(summary.prePeakDays, 'dia', 'dias') : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-xs">Depois do Ápice</dt>
            <dd className="m-0 font-medium">
              {summary.postPeakDays !== null ? plural(summary.postPeakDays, 'dia', 'dias') : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-xs">Sem anotação</dt>
            <dd className={cn('m-0 font-medium', summary.missingDays > 0 && 'text-warning-text')}>
              {plural(summary.missingDays, 'dia', 'dias')}
            </dd>
          </div>
        </dl>
        {summary.daysWithFactors > 0 && (
          <p className="text-muted-foreground m-0 mt-3 text-xs">
            {plural(summary.daysWithFactors, 'dia', 'dias')} com algo diferente anotado (sono, estresse, doença...).
          </p>
        )}
      </CardContent>
      <CardFooter className="flex flex-wrap gap-2">
        <Link
          href={`${routes.frontend.admin.cycle.chart}?cycle=${cycle.id}`}
          className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}>
          Ver gráfico
        </Link>
        <Link
          href={routes.frontend.admin.cycle.print(cycle.id)}
          className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}>
          Imprimir / PDF
        </Link>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" size="sm" icon="trash" className="ml-auto" disabled={deleteCycle.isPending}>
              Excluir
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent destructive>
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir o ciclo de {formatIsoDate(cycle.startDate)}?</AlertDialogTitle>
              <AlertDialogDescription>
                As anotações dos dias continuam guardadas e passam a fazer parte do ciclo anterior. Use quando o ciclo
                foi começado por engano.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel />
              <AlertDialogAction onClick={() => deleteCycle.mutate(cycle.id)}>Excluir ciclo</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardFooter>
    </Card>
  )
}

export default function CycleHistoryPage() {
  const { chart, cycles, observations, isLoading, isError, refetch } = useCycleData()
  const today = todayIso()

  const summaries = useMemo(
    () => cycles.map(cycle => ({ cycle, summary: summarizeCycle(cycle, observations, today) })),
    [cycles, observations, today],
  )
  const stats = describeHistory(summaries.map(item => item.summary))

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
        <QueryErrorCard message="Não foi possível carregar os ciclos." onRetry={refetch} />
      </>
    )
  }

  if (!chart || cycles.length === 0) {
    return (
      <>
        <PageHeader title={PAGE_TITLE} description={PAGE_DESCRIPTION} />
        <EmptyState
          bordered
          icon="history"
          title="Nenhum ciclo ainda"
          description="Cada ciclo começa no 1º dia da menstruação que você anotar."
        />
      </>
    )
  }

  return (
    <>
      <PageHeader
        title={PAGE_TITLE}
        description={PAGE_DESCRIPTION}
        meta={plural(cycles.length, 'ciclo anotado', 'ciclos anotados')}
      />

      {stats.closedCycles > 0 && stats.shortest !== null && stats.longest !== null && (
        <Card>
          <CardHeader>
            <CardTitle>Ciclos encerrados</CardTitle>
            <CardDescription>
              {stats.shortest === stats.longest
                ? `${plural(stats.closedCycles, 'ciclo', 'ciclos')} de ${stats.shortest} dias.`
                : `${plural(stats.closedCycles, 'ciclo', 'ciclos')}, de ${stats.shortest} a ${stats.longest} dias.`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground m-0 text-sm text-pretty">
              Estes números só descrevem o que já aconteceu e não servem para prever o próximo ciclo. Sono, estresse,
              doença e outras mudanças alteram o ciclo; por isso cada dia é avaliado pelo que você observa.
            </p>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col gap-4">
        {summaries.map(({ cycle, summary }) => (
          <CycleHistoryCard key={cycle.id} cycle={cycle} summary={summary} />
        ))}
      </div>

      <CycleDisclaimer />
    </>
  )
}
