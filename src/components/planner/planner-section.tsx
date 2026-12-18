import type * as React from 'react'

import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

import { cn } from '@/lib/utils'

interface PlannerSectionProps {
  title: React.ReactNode
  count?: number
  action?: React.ReactNode
  tone?: 'error'
  className?: string
  children: React.ReactNode
}

/** Card de uma seção do Planner (Atrasadas, Hoje, Notas do dia...) com a lista colada às bordas. */
export function PlannerSection({ title, count, action, tone, className, children }: PlannerSectionProps) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className={cn('flex items-center gap-2', tone === 'error' && 'text-error-text')}>
          {title}
          {count !== undefined && (
            <span className="text-muted-foreground text-sm font-normal tabular-nums">{count}</span>
          )}
        </CardTitle>
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent className="-mx-2 flex flex-col gap-0.5">{children}</CardContent>
    </Card>
  )
}
