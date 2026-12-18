'use client'

import { notFound } from 'next/navigation'
import { useMemo, useState } from 'react'

import { CycleAlertList, PeakSuggestion } from '@/components/cycle/cycle-alerts'
import { CycleChartGrid } from '@/components/cycle/cycle-chart-grid'
import { CycleDayCard } from '@/components/cycle/cycle-day-card'
import { CycleDisclaimer } from '@/components/cycle/cycle-disclaimer'
import { CycleSkeleton } from '@/components/cycle/cycle-skeleton'
import { CycleStampLegend } from '@/components/cycle/cycle-stamp'
import { ObservationForm } from '@/components/cycle/observation-form'
import { ThemeToggle } from '@/components/layout/theme-toggle'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Chip } from '@/components/ui/chip'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

import type { CycleIntention } from '@/lib/cycle/cycle-meta'
import { evaluateCycle } from '@/lib/cycle/rules'

import { buildCycleFixture, type CycleFixtureVariant, FIXTURE_TODAY } from './_fixtures'

type Variant = CycleFixtureVariant | 'loading'

const variants: Array<{ value: Variant; label: string }> = [
  { value: 'regular', label: 'Regular' },
  { value: 'peak-suggested', label: 'Ápice sugerido' },
  { value: 'long-stress', label: 'Longo com estresse' },
  { value: 'slippery-after-peak', label: 'Muco após Ápice' },
  { value: 'flow-bip', label: 'PBI de fluxo' },
  { value: 'loading', label: 'Carregando' },
]

function noop() {}

/** Vitrine do módulo Ciclo com dados fictícios. Só existe em desenvolvimento. */
export default function DevCyclePage() {
  const [variant, setVariant] = useState<Variant>('regular')
  const [intention, setIntention] = useState<CycleIntention>('avoid')
  const [isFormOpen, setIsFormOpen] = useState(false)

  const fixture = useMemo(() => (variant === 'loading' ? null : buildCycleFixture(variant)), [variant])
  const evaluation = useMemo(
    () =>
      fixture
        ? evaluateCycle({
            cycle: { ...fixture.cycle, intention },
            observations: fixture.observations,
            today: FIXTURE_TODAY,
          })
        : null,
    [fixture, intention],
  )

  if (process.env.NODE_ENV !== 'development') {
    notFound()
  }

  const today = evaluation?.days.at(-1)

  return (
    <main className="bg-background text-foreground min-h-svh">
      <div className="mx-auto flex w-full max-w-[960px] flex-col gap-6 px-4 py-8 sm:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl leading-8 font-semibold tracking-[-0.01em]">Vitrine do Ciclo</h1>
            <p className="text-muted-foreground text-sm leading-5">Dados fictícios, sem banco. Hoje = 17/12/2026.</p>
          </div>
          <ThemeToggle />
        </header>

        <div className="flex flex-wrap gap-2">
          <fieldset aria-label="Cenário" className="m-0 flex min-w-0 flex-wrap gap-2 border-0 p-0">
            {variants.map(item => (
              <Chip key={item.value} selected={variant === item.value} onClick={() => setVariant(item.value)}>
                {item.label}
              </Chip>
            ))}
          </fieldset>
          <ToggleGroup
            type="single"
            value={intention}
            onValueChange={value => setIntention(value as CycleIntention)}
            aria-label="Intenção">
            <ToggleGroupItem value="avoid">Espaçar</ToggleGroupItem>
            <ToggleGroupItem value="achieve">Buscar gravidez</ToggleGroupItem>
          </ToggleGroup>
          <Button icon="pencil" disabled={!fixture} onClick={() => setIsFormOpen(true)}>
            Abrir registro
          </Button>
        </div>

        {fixture && (
          <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Observação do dia</DialogTitle>
                <DialogDescription>Só para ver o formulário: salvar aqui não funciona sem banco.</DialogDescription>
              </DialogHeader>
              <ObservationForm
                initialDate={FIXTURE_TODAY}
                today={FIXTURE_TODAY}
                observations={fixture.observations}
                cycles={[fixture.cycle]}
                defaultBipType={fixture.cycle.bipType}
                onDone={() => setIsFormOpen(false)}
              />
            </DialogContent>
          </Dialog>
        )}

        {!evaluation || !today ? (
          <CycleSkeleton />
        ) : (
          <>
            <CycleDayCard day={today} intention={intention} isToday onRecord={noop} />
            {evaluation.probablePeakDate && !evaluation.effectivePeakDate && (
              <PeakSuggestion
                probablePeakDate={evaluation.probablePeakDate}
                today={FIXTURE_TODAY}
                onConfirm={noop}
                onDismiss={noop}
              />
            )}
            <CycleAlertList alerts={evaluation.alerts} onRecord={noop} onRemovePeak={noop} onStartCycle={noop} />
            <Card>
              <CardHeader>
                <CardTitle>Gráfico</CardTitle>
              </CardHeader>
              <CardContent>
                <CycleChartGrid days={evaluation.days} today={FIXTURE_TODAY} onSelectDay={noop} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Regra de cada dia</CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
                  {evaluation.days.map(day => (
                    <li key={day.date} className="flex gap-3">
                      <span className="text-muted-foreground w-10 shrink-0 font-mono">{day.cycleDay}</span>
                      <span>{day.ruleLabel}</span>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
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
        )}
      </div>
    </main>
  )
}
