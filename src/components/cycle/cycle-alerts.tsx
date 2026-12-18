'use client'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

import { formatIsoShort } from '@/lib/cycle/cycle-format'
import { addDays, type CycleAlert, type IsoDate } from '@/lib/cycle/rules'

export interface PeakSuggestionProps {
  probablePeakDate: IsoDate
  today: IsoDate
  isSaving?: boolean
  onConfirm: () => void
  onDismiss: () => void
}

/** "Ontem pode ter sido o Ápice?": o app sugere, ela confirma. */
export function PeakSuggestion({ probablePeakDate, today, isSaving, onConfirm, onDismiss }: PeakSuggestionProps) {
  const when = addDays(probablePeakDate, 1) === today ? 'Ontem' : `O dia ${formatIsoShort(probablePeakDate)}`

  return (
    <Alert tone="info" icon="sparkle">
      <AlertTitle>{when} pode ter sido o Ápice?</AlertTitle>
      <AlertDescription>
        Foi o último dia de sensação escorregadia anotado, e o dia seguinte já não teve essa sensação. Confirme se você
        também reconhece o Ápice nesse dia.
      </AlertDescription>
      <AlertAction>
        <Button size="sm" loading={isSaving} onClick={onConfirm}>
          Confirmar Ápice
        </Button>
        <Button size="sm" variant="ghost" disabled={isSaving} onClick={onDismiss}>
          Ainda não
        </Button>
      </AlertAction>
    </Alert>
  )
}

export interface CycleAlertListProps {
  alerts: CycleAlert[]
  isSaving?: boolean
  onRecord: (date: IsoDate) => void
  onRemovePeak: () => void
  onStartCycle: (date: IsoDate) => void
}

function formatDateList(dates: IsoDate[]) {
  const shown = dates.slice(-3).map(formatIsoShort)
  return dates.length > 3 ? `${shown.join(', ')} e mais ${dates.length - 3}` : shown.join(', ')
}

/** Avisos do ciclo vindos do motor de regras. */
export function CycleAlertList({ alerts, isSaving, onRecord, onRemovePeak, onStartCycle }: CycleAlertListProps) {
  if (alerts.length === 0) return null

  return (
    <div className="flex flex-col gap-3">
      {alerts.map(alert => {
        switch (alert.type) {
          case 'slippery_after_peak':
            return (
              <Alert key={alert.type} tone="warning">
                <AlertTitle>A sensação escorregadia voltou depois do Ápice</AlertTitle>
                <AlertDescription>
                  Em {formatIsoShort(alert.date)}. Talvez aquele não tenha sido o Ápice: as Regras dos Primeiros Dias
                  voltaram a valer até você reconhecer um novo Ápice.
                </AlertDescription>
                <AlertAction>
                  <Button size="sm" loading={isSaving} onClick={onRemovePeak}>
                    Remover o Ápice confirmado
                  </Button>
                </AlertAction>
              </Alert>
            )
          case 'possible_new_cycle':
            return (
              <Alert key={alert.type} tone="info" icon="droplet">
                <AlertTitle>Sangramento depois da contagem do Ápice</AlertTitle>
                <AlertDescription>
                  Em {formatIsoShort(alert.date)}. Se for a menstruação, comece um novo ciclo nesse dia.
                </AlertDescription>
                <AlertAction>
                  <Button size="sm" loading={isSaving} onClick={() => onStartCycle(alert.date)}>
                    Começar ciclo em {formatIsoShort(alert.date)}
                  </Button>
                </AlertAction>
              </Alert>
            )
          case 'bleeding_outside_menstruation':
            return (
              <Alert key={alert.type} tone="info" icon="droplet">
                <AlertTitle>Sangramento fora da menstruação</AlertTitle>
                <AlertDescription>
                  Em {formatDateList(alert.dates)}. Conta como mudança no PBI (Regra 3). Converse com a instrutora se
                  acontecer com frequência.
                </AlertDescription>
              </Alert>
            )
          case 'missing_observation': {
            const last = alert.dates.at(-1)
            return (
              <Alert key={alert.type} tone="warning" icon="calendar">
                <AlertTitle>
                  {alert.dates.length === 1 ? '1 dia sem anotação' : `${alert.dates.length} dias sem anotação`}
                </AlertTitle>
                <AlertDescription>
                  {formatDateList(alert.dates)}. Sem a anotação o app não avalia o dia e trata como possivelmente
                  fértil.
                </AlertDescription>
                {last && (
                  <AlertAction>
                    <Button size="sm" onClick={() => onRecord(last)}>
                      Anotar {formatIsoShort(last)}
                    </Button>
                  </AlertAction>
                )}
              </Alert>
            )
          }
        }
        return null
      })}
    </div>
  )
}
