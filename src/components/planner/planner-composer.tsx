'use client'

import { useRouter } from 'next/navigation'
import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react'

import { type TaskDefaults, TaskSheet } from '@/components/planner/task-sheet'

import { type PlannerTaskItem, useCreatePlannerNote, usePlannerSpaceId } from '@/hooks/use-planner'

import type { IsoDate } from '@/lib/planner/iso-date'
import { routes } from '@/lib/routes'

interface NoteDefaults {
  folderId?: string | null
  date?: IsoDate | null
}

interface PlannerComposerContextValue {
  /** Abre a edição de uma tarefa. */
  openTask: (task: PlannerTaskItem) => void
  /** Abre o formulário de nova tarefa, já com data ou pasta. */
  newTask: (defaults?: TaskDefaults) => void
  /** Cria uma nota vazia e abre o editor. */
  newNote: (defaults?: NoteDefaults) => void
  isCreatingNote: boolean
}

const PlannerComposerContext = createContext<PlannerComposerContextValue | undefined>(undefined)

type SheetState = { task: PlannerTaskItem | null; defaults?: TaskDefaults } | null

/** Um só formulário de tarefa para todas as telas do Planner. */
export function PlannerComposerProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const { spaceId } = usePlannerSpaceId()
  const createNote = useCreatePlannerNote()
  const [sheet, setSheet] = useState<SheetState>(null)

  const openTask = useCallback((task: PlannerTaskItem) => setSheet({ task }), [])
  const newTask = useCallback((defaults?: TaskDefaults) => setSheet({ task: null, defaults }), [])

  const { mutate: createNoteMutate, isPending: isCreatingNote } = createNote
  const newNote = useCallback(
    (defaults?: NoteDefaults) => {
      if (!spaceId) return
      createNoteMutate(
        { spaceId, folderId: defaults?.folderId ?? null, date: defaults?.date ?? null },
        { onSuccess: note => router.push(routes.frontend.admin.planner.note(note.id)) },
      )
    },
    [createNoteMutate, router, spaceId],
  )

  const value = useMemo(
    () => ({ openTask, newTask, newNote, isCreatingNote }),
    [openTask, newTask, newNote, isCreatingNote],
  )

  return (
    <PlannerComposerContext.Provider value={value}>
      {children}
      {spaceId && (
        <TaskSheet
          open={sheet !== null}
          onOpenChange={open => !open && setSheet(null)}
          spaceId={spaceId}
          task={sheet?.task}
          defaults={sheet?.defaults}
        />
      )}
    </PlannerComposerContext.Provider>
  )
}

export function usePlannerComposer() {
  const context = useContext(PlannerComposerContext)
  if (!context) {
    throw new Error('usePlannerComposer precisa de PlannerComposerProvider')
  }
  return context
}
