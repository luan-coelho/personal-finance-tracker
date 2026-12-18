'use client'

import Link from 'next/link'
import { use, useMemo } from 'react'

import type { CycleObservation } from '@/app/db/schemas/cycle-observation-schema'

import { CycleChartGrid } from '@/components/cycle/cycle-chart-grid'
import { CycleSkeleton } from '@/components/cycle/cycle-skeleton'
import { CycleStamp, CycleStampLegend } from '@/components/cycle/cycle-stamp'
import { QueryErrorCard } from '@/components/query-error-card'
import { Button, buttonVariants } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'

import { useCycleData } from '@/hooks/use-cycle'

import { formatIsoDate, formatIsoShort, todayIso } from '@/lib/cycle/cycle-format'
import {
  appearanceMeta,
  bipTypeMeta,
  bleedingMeta,
  cycleIntentionMeta,
  type DayFactor,
  dayFactorMeta,
  sensationMeta,
} from '@/lib/cycle/cycle-meta'
import { addDays, type CycleDayEvaluation, evaluateCycle } from '@/lib/cycle/rules'
import { routes } from '@/lib/routes'
import { cn } from '@/lib/utils'

/**
 * Folha do ciclo para a instrutora: A4 deitado, sempre em tema claro, com as cores dos selos
 * preservadas (`print-color-adjust: exact` no selo). "Salvar como PDF" sai do diálogo de impressão.
 */
const PRINT_STYLES = `
@page { size: A4 landscape; margin: 10mm; }
@media print {
  [data-slot="sidebar"], [data-slot="sidebar-gap"], [data-slot="sidebar-container"] { display: none !important; }
  [data-slot="app-content"] { padding: 0 !important; gap: 0 !important; }
  html, body { background: #fff !important; }
}
`

function describeObservation(day: CycleDayEvaluation<CycleObservation>) {
  const observation = day.observation
  if (!observation) return null
  const parts: string[] = []
  if (observation.bleeding !== 'none') parts.push(bleedingMeta[observation.bleeding].label)
  parts.push(sensationMeta[observation.sensation].label)
  if (observation.appearance !== 'nothing') parts.push(appearanceMeta[observation.appearance].label)
  return parts.join(' · ')
}

interface PrintPageProps {
  params: Promise<{ cycleId: string }>
}

export default function CyclePrintPage({ params }: PrintPageProps) {
  const { cycleId } = use(params)
  const { chart, cycles, observations, isLoading, isError, refetch } = useCycleData()
  const today = todayIso()
  const cycle = cycles.find(item => item.id === cycleId)

  const evaluation = useMemo(
    () => (cycle ? evaluateCycle({ cycle, observations, today }) : null),
    [cycle, observations, today],
  )

  if (isLoading) return <CycleSkeleton />
  if (isError) return <QueryErrorCard message="Não foi possível carregar o ciclo." onRetry={refetch} />
  if (!chart || !cycle || !evaluation) {
    return (
      <EmptyState
        bordered
        icon="file-text"
        title="Ciclo não encontrado"
        action={
          <Link href={routes.frontend.admin.cycle.history} className={buttonVariants({ variant: 'outline' })}>
            Ver ciclos
          </Link>
        }
      />
    )
  }

  const lastDay = cycle.nextStartDate ? addDays(cycle.nextStartDate, -1) : today
  const peakDay = evaluation.days.find(day => day.isPeak)

  return (
    <>
      <style>{PRINT_STYLES}</style>

      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Button variant="primary" icon="download" onClick={() => window.print()}>
          Imprimir ou salvar PDF
        </Button>
        <Link href={routes.frontend.admin.cycle.history} className={buttonVariants({ variant: 'ghost' })}>
          Voltar
        </Link>
        <p className="text-muted-foreground m-0 w-full text-xs">
          No celular, escolha &ldquo;Salvar como PDF&rdquo; no diálogo de impressão. Ative &ldquo;gráficos de
          fundo&rdquo; se as cores dos selos não aparecerem.
        </p>
      </div>

      <article className="theme-light bg-card text-foreground border-border rounded-md border p-6 shadow-sm print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <header className="mb-5 flex flex-wrap items-start justify-between gap-4 border-b pb-4">
          <div className="flex flex-col gap-1">
            <h1 className="m-0 text-lg leading-6 font-semibold">Gráfico do ciclo · Método de Ovulação Billings</h1>
            <p className="text-muted-foreground m-0 text-sm">
              {chart.owner.name} · {formatIsoDate(cycle.startDate)} a {formatIsoDate(lastDay)}
              {cycle.nextStartDate ? '' : ' (em andamento)'} · {evaluation.days.length} dias
            </p>
          </div>
          <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            <dt className="text-muted-foreground">PBI</dt>
            <dd className="m-0">
              {bipTypeMeta[cycle.bipType].label}
              {cycle.bipDescription ? `: ${cycle.bipDescription}` : ''}
            </dd>
            <dt className="text-muted-foreground">Ápice</dt>
            <dd className="m-0">
              {peakDay ? `${formatIsoDate(peakDay.date)} (${peakDay.cycleDay}º dia)` : 'Não confirmado'}
            </dd>
            <dt className="text-muted-foreground">Intenção</dt>
            <dd className="m-0">{cycleIntentionMeta[cycle.intention].label}</dd>
          </dl>
        </header>

        <CycleChartGrid
          days={evaluation.days}
          today={today}
          className="grid-cols-[repeat(auto-fill,minmax(3rem,1fr))]"
        />

        <table className="mt-6 w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b">
              <th className="py-1.5 pr-2 font-semibold">Dia</th>
              <th className="py-1.5 pr-2 font-semibold">Data</th>
              <th className="py-1.5 pr-2 font-semibold">Selo</th>
              <th className="py-1.5 pr-2 font-semibold">Observação</th>
              <th className="py-1.5 pr-2 font-semibold">Descrição</th>
              <th className="py-1.5 pr-2 font-semibold">Fatores e notas</th>
            </tr>
          </thead>
          <tbody>
            {evaluation.days.map(day => {
              const observation = day.observation
              const factors = ((observation?.factors ?? []) as DayFactor[]).map(factor => dayFactorMeta[factor].label)
              const notes = [...factors, observation?.notes].filter(Boolean).join(' · ')
              return (
                <tr
                  key={day.date}
                  className={cn('break-inside-avoid border-b align-top', !observation && 'text-muted-foreground')}>
                  <td className="py-1 pr-2 font-mono">{day.cycleDay}</td>
                  <td className="py-1 pr-2 font-mono">{formatIsoShort(day.date)}</td>
                  <td className="py-1 pr-2">
                    <CycleStamp
                      stamp={day.stamp}
                      isPeak={day.isPeak}
                      daysAfterPeak={day.daysAfterPeak}
                      intercourse={observation?.intercourse}
                      size="sm"
                    />
                  </td>
                  <td className="py-1 pr-2">{describeObservation(day) ?? 'Sem anotação'}</td>
                  <td className="py-1 pr-2">{observation?.description ?? ''}</td>
                  <td className="py-1 pr-2">{notes}</td>
                </tr>
              )
            })}
          </tbody>
        </table>

        <section className="mt-6 break-inside-avoid">
          <h2 className="m-0 mb-2 text-sm font-semibold">Legenda</h2>
          <CycleStampLegend className="sm:grid-cols-4 print:grid-cols-4" />
        </section>

        <p className="text-muted-foreground m-0 mt-4 text-[11px]">
          Gerado em {formatIsoDate(today)} a partir das anotações do casal. Os selos e a contagem são sugestões baseadas
          nas observações de cada dia, sem previsão por calendário; a interpretação é feita com a instrutora.
        </p>
      </article>
    </>
  )
}
