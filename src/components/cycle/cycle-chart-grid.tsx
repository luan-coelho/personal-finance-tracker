import type { CycleObservation } from '@/app/db/schemas/cycle-observation-schema'

import { CycleStamp, describeStamp } from '@/components/cycle/cycle-stamp'
import { Icon } from '@/components/ui/icon'

import { formatIsoShort } from '@/lib/cycle/cycle-format'
import { type DayFactor, dayFactorMeta } from '@/lib/cycle/cycle-meta'
import type { CycleDayEvaluation, IsoDate } from '@/lib/cycle/rules'
import { cn } from '@/lib/utils'

export interface CycleChartGridProps {
  days: CycleDayEvaluation<CycleObservation>[]
  today: IsoDate
  /** Tocar num dia abre o registro dele. Sem isso a grade é só leitura (impressão). */
  onSelectDay?: (date: IsoDate) => void
  className?: string
}

function describeDay(day: CycleDayEvaluation<CycleObservation>) {
  const factors = (day.observation?.factors ?? []) as DayFactor[]
  const parts = [
    `Dia ${day.cycleDay}, ${formatIsoShort(day.date)}`,
    describeStamp({
      stamp: day.stamp,
      isPeak: day.isPeak,
      daysAfterPeak: day.daysAfterPeak,
      intercourse: day.observation?.intercourse,
    }),
    day.ruleLabel,
  ]
  if (factors.length > 0) parts.push(factors.map(factor => dayFactorMeta[factor].label).join(', '))
  return parts.join('. ')
}

/**
 * Gráfico do ciclo como o de papel do MOB: uma casa por dia, do dia 1 até hoje. Dias futuros não
 * aparecem: o gráfico só mostra o que foi observado.
 */
export function CycleChartGrid({ days, today, onSelectDay, className }: CycleChartGridProps) {
  return (
    <ol
      className={cn(
        'm-0 grid list-none grid-cols-[repeat(auto-fill,minmax(3.25rem,1fr))] gap-x-1.5 gap-y-3 p-0',
        className,
      )}>
      {days.map(day => {
        const hasFactors = (day.observation?.factors?.length ?? 0) > 0
        const isToday = day.date === today
        const content = (
          <>
            <span
              className={cn('text-muted-foreground text-[11px] leading-3 font-medium', isToday && 'text-primary-text')}>
              {day.cycleDay}
            </span>
            <CycleStamp
              stamp={day.stamp}
              isPeak={day.isPeak}
              daysAfterPeak={day.daysAfterPeak}
              intercourse={day.observation?.intercourse}
            />
            <span className="text-muted-foreground flex items-center gap-0.5 font-mono text-[10px] leading-3">
              {formatIsoShort(day.date)}
              {hasFactors && <Icon name="info" size={10} className="text-warning-text" />}
            </span>
          </>
        )

        return (
          <li key={day.date} className="flex justify-center">
            {onSelectDay ? (
              <button
                type="button"
                aria-label={describeDay(day)}
                title={describeDay(day)}
                aria-current={isToday ? 'date' : undefined}
                onClick={() => onSelectDay(day.date)}
                className={cn(
                  'rounded-control flex cursor-pointer flex-col items-center gap-1.5 border-0 bg-transparent px-1 py-1.5 outline-none',
                  'hover:bg-accent focus-visible:shadow-focus-ring transition-colors duration-120',
                  isToday && 'bg-primary-soft',
                )}>
                {content}
              </button>
            ) : (
              <div className="flex flex-col items-center gap-1.5 px-1 py-1.5" title={describeDay(day)}>
                {content}
              </div>
            )}
          </li>
        )
      })}
    </ol>
  )
}
