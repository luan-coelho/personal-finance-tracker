import type { CycleObservation } from '@/app/db/schemas/cycle-observation-schema'

import { CycleStamp } from '@/components/cycle/cycle-stamp'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

import { type CycleIntention, sensationMeta, stampMeta } from '@/lib/cycle/cycle-meta'
import type { CycleDayEvaluation } from '@/lib/cycle/rules'

type DayStatus = { label: string; tone: 'success' | 'warning' | 'neutral' | 'primary' | 'info' }

/** Situação do dia em uma palavra, conforme a intenção do ciclo. */
export function describeDayStatus(day: CycleDayEvaluation, intention: CycleIntention): DayStatus {
  if (day.guidance === 'no_observation') return { label: 'Sem observação', tone: 'neutral' }

  if (intention === 'achieve') {
    if (day.conceptionLikely) return { label: 'Fértil', tone: 'primary' }
    if (day.isAvailable || day.stamp === 'bleeding') return { label: 'Pouco provável', tone: 'neutral' }
    return { label: 'Possivelmente fértil', tone: 'info' }
  }

  if (day.guidance === 'available_any_time') return { label: 'Disponível', tone: 'success' }
  if (day.isAvailable) return { label: 'Disponível à noite', tone: 'success' }
  return { label: 'Evitar', tone: 'warning' }
}

export interface CycleDayCardProps {
  day: CycleDayEvaluation<CycleObservation>
  intention: CycleIntention
  isToday: boolean
  onRecord: () => void
}

/** Cartão principal da tela Hoje: selo, regra do dia e explicação. Nenhuma previsão. */
export function CycleDayCard({ day, intention, isToday, onRecord }: CycleDayCardProps) {
  const status = describeDayStatus(day, intention)
  const observation = day.observation

  return (
    <Card>
      <CardContent className="flex flex-col gap-5">
        <div className="flex items-start gap-4">
          <CycleStamp
            stamp={day.stamp}
            isPeak={day.isPeak}
            daysAfterPeak={day.daysAfterPeak}
            intercourse={observation?.intercourse}
            size="lg"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
                {isToday ? 'Hoje' : 'Dia'} · {day.cycleDay}º dia do ciclo
              </span>
              <Badge tone={status.tone} dot>
                {status.label}
              </Badge>
            </div>
            <h2 className="m-0 text-xl leading-7 font-semibold text-pretty">{day.ruleLabel}</h2>
            <p className="text-muted-foreground m-0 text-sm text-pretty">{day.explanation}</p>
          </div>
        </div>

        {observation ? (
          <dl className="bg-muted m-0 grid grid-cols-2 gap-x-4 gap-y-2 rounded-md px-4 py-3 text-sm">
            <div>
              <dt className="text-muted-foreground text-xs">Selo</dt>
              <dd className="m-0 font-medium">{stampMeta[day.stamp].label}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">Sensação</dt>
              <dd className="m-0 font-medium">{sensationMeta[observation.sensation].label}</dd>
            </div>
            {observation.description && (
              <div className="col-span-2">
                <dt className="text-muted-foreground text-xs">Nas suas palavras</dt>
                <dd className="m-0">{observation.description}</dd>
              </div>
            )}
          </dl>
        ) : null}

        <Button variant={observation ? 'outline' : 'primary'} icon={observation ? 'pencil' : 'plus'} onClick={onRecord}>
          {observation ? 'Editar observação' : isToday ? 'Registrar observação de hoje' : 'Registrar observação'}
        </Button>
      </CardContent>
    </Card>
  )
}
