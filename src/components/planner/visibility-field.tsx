'use client'

import { Icon } from '@/components/ui/icon'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

import type { PlannerVisibility } from '@/lib/planner/planner-meta'
import { cn } from '@/lib/utils'

interface VisibilityFieldProps {
  value: PlannerVisibility
  onChange: (value: PlannerVisibility) => void
  disabled?: boolean
  /** Por que não dá para mudar (ex.: "Dentro de pasta privada tudo é privado."). */
  hint?: string
  id?: string
}

/** Privada (só eu) ou Compartilhada (membros do espaço). */
export function VisibilityField({ value, onChange, disabled, hint, id }: VisibilityFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <ToggleGroup
        id={id}
        type="single"
        value={value}
        onValueChange={next => onChange(next as PlannerVisibility)}
        disabled={disabled}
        aria-label="Quem pode ver"
        fullWidth>
        <ToggleGroupItem value="private" icon="lock">
          Só eu
        </ToggleGroupItem>
        <ToggleGroupItem value="shared" icon="users">
          Espaço
        </ToggleGroupItem>
      </ToggleGroup>
      <p className="text-muted-foreground text-xs leading-4">
        {hint ?? (value === 'private' ? 'Só você vê, mesmo dentro do espaço.' : 'Todos os membros do espaço veem.')}
      </p>
    </div>
  )
}

/** Marca discreta para itens compartilhados (o padrão é privado, então só o compartilhado aparece). */
export function SharedMark({ visibility, className }: { visibility: PlannerVisibility; className?: string }) {
  if (visibility !== 'shared') return null
  return (
    <span
      className={cn('text-muted-foreground inline-flex items-center', className)}
      title="Compartilhada com o espaço">
      <Icon name="users" size={14} label="Compartilhada" />
    </span>
  )
}
