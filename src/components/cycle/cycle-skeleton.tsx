import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

export function CycleSkeleton() {
  return (
    <Card aria-busy="true" aria-label="Carregando">
      <CardContent className="flex flex-col gap-5">
        <div className="flex items-start gap-4">
          <Skeleton className="size-16 rounded-md" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-6 w-56" />
            <Skeleton className="h-4 w-full" />
          </div>
        </div>
        <Skeleton className="h-control-md w-full rounded-full" />
      </CardContent>
    </Card>
  )
}
