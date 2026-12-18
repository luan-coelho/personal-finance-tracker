'use client'

import { VisibilityField } from '@/components/planner/visibility-field'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

import { useUpdatePlannerRoutine } from '@/hooks/use-planner'

import type { PlannerVisibility } from '@/lib/planner/planner-meta'

interface RoutineVisibilityDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  spaceId: string
  visibility: PlannerVisibility
}

/** Quem pode ver a própria rotina; salva ao escolher. */
export function RoutineVisibilityDialog({ open, onOpenChange, spaceId, visibility }: RoutineVisibilityDialogProps) {
  const updateRoutine = useUpdatePlannerRoutine()
  // Enquanto salva, mostra a escolha nova; se falhar, volta para a que está valendo.
  const shown = updateRoutine.isPending ? updateRoutine.variables.visibility : visibility

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Quem pode ver a sua rotina</DialogTitle>
          <DialogDescription>Vale para a semana inteira. Só você altera a rotina.</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <VisibilityField
            value={shown}
            onChange={next => next !== visibility && updateRoutine.mutate({ spaceId, visibility: next })}
            disabled={updateRoutine.isPending}
          />
        </DialogBody>
        <DialogFooter showCloseButton />
      </DialogContent>
    </Dialog>
  )
}
