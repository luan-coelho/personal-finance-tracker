'use client'

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react'

import { ObservationForm } from '@/components/cycle/observation-form'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'

import { useCycleData } from '@/hooks/use-cycle'

import { formatIsoWeekday, todayIso } from '@/lib/cycle/cycle-format'
import type { IsoDate } from '@/lib/cycle/rules'

/** Parâmetro de URL que abre o registro (atalho "Anotar observação" do ícone do app). */
export const NEW_OBSERVATION_PARAM = 'new'

interface ObservationComposerContextValue {
  /** Abre o registro do dia (hoje, se nenhuma data for passada). */
  openObservation: (date?: IsoDate) => void
}

const ObservationComposerContext = createContext<ObservationComposerContextValue | undefined>(undefined)

/** Registro único de observação do módulo Ciclo: Hoje, Gráfico e o atalho do ícone abrem o mesmo. */
export function ObservationComposerProvider({ children }: { children: ReactNode }) {
  const [date, setDate] = useState<IsoDate | null>(null)
  const { chart, cycles, observations } = useCycleData()

  const openObservation = useCallback((next?: IsoDate) => setDate(next ?? todayIso()), [])
  const close = useCallback(() => setDate(null), [])
  const value = useMemo(() => ({ openObservation }), [openObservation])

  // Atalho do ícone do app: `?new=1` abre o registro de hoje e sai da URL.
  useEffect(() => {
    const url = new URL(window.location.href)
    if (!url.searchParams.has(NEW_OBSERVATION_PARAM)) return
    url.searchParams.delete(NEW_OBSERVATION_PARAM)
    window.history.replaceState(window.history.state, '', url)
    setDate(todayIso())
  }, [])

  const isOpen = date !== null && !!chart

  return (
    <ObservationComposerContext.Provider value={value}>
      {children}
      <Dialog open={isOpen} onOpenChange={open => !open && close()}>
        <DialogContent onInteractOutside={event => event.preventDefault()}>
          <DialogHeader>
            <DialogTitle>Observação do dia</DialogTitle>
            {date && <DialogDescription className="capitalize">{formatIsoWeekday(date)}</DialogDescription>}
          </DialogHeader>
          {isOpen && chart && (
            <ObservationForm
              initialDate={date}
              today={todayIso()}
              observations={observations}
              cycles={cycles}
              defaultBipType={chart.bipType}
              onDone={close}
            />
          )}
        </DialogContent>
      </Dialog>
    </ObservationComposerContext.Provider>
  )
}

export function useObservationComposer() {
  const context = useContext(ObservationComposerContext)
  if (!context) {
    throw new Error('useObservationComposer precisa de ObservationComposerProvider')
  }
  return context
}
