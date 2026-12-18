import { Icon } from '@/components/ui/icon'

import { type Stamp, stampMeta } from '@/lib/cycle/cycle-meta'
import { cn } from '@/lib/utils'

/**
 * Cores dos selos do gráfico de papel do MOB. São fixas (iguais no tema escuro), como os selos
 * de verdade, e saem coloridas na impressão.
 */
const stampClass: Record<Stamp, string> = {
  bleeding: 'border-[#b42318] bg-[#d92d20] text-white',
  dry: 'border-[#15803d] bg-[#16a34a] text-white',
  fertile: 'border-[#98a2b3] bg-white text-[#344054]',
  infertile_flow: 'border-[#ca8a04] bg-[#facc15] text-[#713f12]',
  missing: 'border-dashed border-border-strong bg-transparent text-muted-foreground',
}

const sizeClass = {
  sm: 'size-9 text-sm',
  md: 'size-11 text-base',
  lg: 'size-16 text-2xl',
} as const

export interface CycleStampProps {
  stamp: Stamp
  isPeak?: boolean
  /** Mostra 1, 2 ou 3 nos dias de contagem após o Ápice. */
  daysAfterPeak?: number | null
  intercourse?: boolean
  size?: keyof typeof sizeClass
  className?: string
}

export function describeStamp({ stamp, isPeak, daysAfterPeak, intercourse }: CycleStampProps) {
  const parts: string[] = [stampMeta[stamp].label]
  if (isPeak) parts.push('Ápice')
  if (daysAfterPeak && daysAfterPeak <= 3) parts.push(`dia ${daysAfterPeak} após o Ápice`)
  if (intercourse) parts.push('relação')
  return parts.join(', ')
}

/**
 * Selo do dia: cor e símbolo juntos (• sangramento, | seco, O possivelmente fértil, = fluxo
 * infértil), X no Ápice, número nos dias 1-2-3 e um coração pequeno quando houve relação.
 */
export function CycleStamp(props: CycleStampProps) {
  const { stamp, isPeak = false, daysAfterPeak, intercourse = false, size = 'md', className } = props
  const countLabel = daysAfterPeak && daysAfterPeak <= 3 ? daysAfterPeak : null

  return (
    <span
      role="img"
      aria-label={describeStamp(props)}
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center rounded-md border-2 font-mono leading-none font-semibold print:[print-color-adjust:exact]',
        stampClass[stamp],
        sizeClass[size],
        className,
      )}>
      <span aria-hidden="true">{isPeak ? 'X' : stampMeta[stamp].symbol}</span>
      {countLabel && (
        <span
          aria-hidden="true"
          className="bg-foreground text-background absolute -top-1.5 -right-1.5 inline-flex size-4.5 items-center justify-center rounded-full text-[11px] font-bold">
          {countLabel}
        </span>
      )}
      {intercourse && (
        <span
          aria-hidden="true"
          className="bg-card text-error-text border-border absolute -bottom-1.5 -left-1.5 inline-flex size-4.5 items-center justify-center rounded-full border">
          <Icon name="heart" size={10} strokeWidth={2.5} />
        </span>
      )}
    </span>
  )
}

/** Legenda dos selos, para o gráfico e a impressão. */
export function CycleStampLegend({ className }: { className?: string }) {
  const items: Stamp[] = ['bleeding', 'dry', 'fertile', 'infertile_flow', 'missing']

  return (
    <ul className={cn('m-0 grid list-none gap-2 p-0 sm:grid-cols-2', className)}>
      {items.map(stamp => (
        <li key={stamp} className="flex items-center gap-3">
          <CycleStamp stamp={stamp} size="sm" />
          <span className="flex min-w-0 flex-col">
            <span className="text-sm font-medium">{stampMeta[stamp].label}</span>
            <span className="text-muted-foreground text-xs">{stampMeta[stamp].description}</span>
          </span>
        </li>
      ))}
      <li className="flex items-center gap-3">
        <CycleStamp stamp="fertile" isPeak size="sm" />
        <span className="flex min-w-0 flex-col">
          <span className="text-sm font-medium">Ápice (X)</span>
          <span className="text-muted-foreground text-xs">
            Último dia de sensação escorregadia; depois, dias 1, 2 e 3
          </span>
        </span>
      </li>
      <li className="flex items-center gap-3">
        <CycleStamp stamp="dry" intercourse size="sm" />
        <span className="flex min-w-0 flex-col">
          <span className="text-sm font-medium">Relação</span>
          <span className="text-muted-foreground text-xs">Coração no canto do selo</span>
        </span>
      </li>
    </ul>
  )
}
