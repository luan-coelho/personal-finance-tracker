'use client'

import { type FormEvent, useState } from 'react'

import { IconButton } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

import { useCreatePlannerTask } from '@/hooks/use-planner'

import type { IsoDate } from '@/lib/planner/iso-date'

interface QuickAddTaskProps {
  spaceId: string
  placeholder: string
  doDate?: IsoDate | null
  folderId?: string | null
  /** Visibilidade herdada da pasta (o servidor força privada em pasta privada). */
  visibility?: 'private' | 'shared'
}

/** Campo para anotar uma tarefa rápido: Enter cria e o campo fica pronto para a próxima. */
export function QuickAddTask({ spaceId, placeholder, doDate = null, folderId = null, visibility }: QuickAddTaskProps) {
  const [title, setTitle] = useState('')
  const createTask = useCreatePlannerTask()

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const value = title.trim()
    if (!value || createTask.isPending) return
    createTask.mutate(
      { spaceId, title: value, doDate, folderId, ...(visibility ? { visibility } : {}) },
      { onSuccess: () => setTitle('') },
    )
  }

  return (
    <form onSubmit={handleSubmit} className="flex items-center gap-2">
      <Input
        icon="plus"
        value={title}
        onChange={event => setTitle(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        maxLength={300}
        autoComplete="off"
        enterKeyHint="done"
        className="flex-1"
      />
      <IconButton
        type="submit"
        icon="arrow-right"
        label="Adicionar tarefa"
        variant="outline"
        loading={createTask.isPending}
        disabled={!title.trim()}
      />
    </form>
  )
}
