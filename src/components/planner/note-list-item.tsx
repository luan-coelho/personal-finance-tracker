'use client'

import { SharedMark } from '@/components/planner/visibility-field'
import { Icon } from '@/components/ui/icon'
import { ListItem } from '@/components/ui/list-item'

import type { PlannerNoteItem } from '@/hooks/use-planner'

import { formatShort, type IsoDate } from '@/lib/planner/iso-date'
import { routes } from '@/lib/routes'

interface NoteListItemProps {
  note: PlannerNoteItem
  today: IsoDate
  /** Esconde a data quando a lista já é do dia. */
  hideDate?: boolean
  folderName?: string
}

export function NoteListItem({ note, today, hideDate, folderName }: NoteListItemProps) {
  const meta = [
    !hideDate && note.date ? formatShort(note.date, today) : null,
    folderName,
    note.preview?.replace(/\s+/g, ' ').trim() || null,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <ListItem
      href={routes.frontend.admin.planner.note(note.id)}
      icon="file-text"
      tone={note.pinned ? 'primary' : 'muted'}
      title={note.title || 'Sem título'}
      meta={meta || 'Nota vazia'}
      right={
        <span className="flex items-center gap-2">
          {note.pinned && <Icon name="pin" size={14} label="Fixada" className="text-muted-foreground" />}
          <SharedMark visibility={note.visibility} />
        </span>
      }
    />
  )
}
