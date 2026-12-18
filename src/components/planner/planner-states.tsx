import { EmptyState } from '@/components/ui/empty-state'
import { Skeleton } from '@/components/ui/skeleton'

/** O Planner é por espaço: sem um selecionado não há o que mostrar. */
export function PlannerNoSpace() {
  return (
    <EmptyState
      bordered
      icon="layers"
      title="Nenhum espaço selecionado"
      description="Selecione um espaço na barra lateral: as notas e tarefas do Planner ficam dentro dele."
    />
  )
}

export function PlannerListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="border-border bg-card flex flex-col gap-3 rounded-lg border p-5" aria-busy>
      <Skeleton className="h-5 w-32" />
      {Array.from({ length: rows }, (_, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: linhas fixas do esqueleto
        <div key={index} className="flex items-center gap-3">
          <Skeleton className="size-5 rounded-sm" />
          <Skeleton className="h-4 flex-1" />
        </div>
      ))}
    </div>
  )
}
