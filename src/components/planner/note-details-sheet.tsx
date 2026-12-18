'use client'

import { useId } from 'react'

import { FolderSelect } from '@/components/planner/folder-select'
import { VisibilityField } from '@/components/planner/visibility-field'
import { IconButton } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/date-picker'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Switch } from '@/components/ui/switch'

import { type PlannerNoteDetail, usePlannerFolders, useUpdatePlannerNote } from '@/hooks/use-planner'

import { useSession } from '@/lib/auth-client'
import { isoToLocalDate, localDateToIso } from '@/lib/planner/iso-date'

interface NoteDetailsSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  note: PlannerNoteDetail
}

/** Pasta, nota do dia, fixação e quem pode ver. Cada mudança salva na hora. */
export function NoteDetailsSheet({ open, onOpenChange, note }: NoteDetailsSheetProps) {
  const ids = useId()
  const { data: session } = useSession()
  const { data: folders = [] } = usePlannerFolders(note.spaceId)
  const updateNote = useUpdatePlannerNote()

  const folder = folders.find(item => item.id === note.folderId) ?? null
  const inPrivateFolder = folder?.visibility === 'private'
  const isCreator = note.createdBy === session?.user.id
  const readOnly = !note.canEdit
  const save = (data: Parameters<typeof updateNote.mutate>[0]['data']) => updateNote.mutate({ id: note.id, data })

  const visibilityHint = inPrivateFolder
    ? 'Dentro de pasta privada tudo é privado.'
    : !isCreator
      ? 'Só quem criou a nota muda quem pode ver.'
      : undefined

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Detalhes da nota</SheetTitle>
          <SheetDescription>
            {readOnly ? 'Você só pode ver esta nota.' : 'As mudanças são salvas na hora.'}
          </SheetDescription>
        </SheetHeader>
        <SheetBody>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor={`${ids}-folder`}>Pasta</FieldLabel>
              <FolderSelect
                id={`${ids}-folder`}
                folders={folders}
                value={note.folderId}
                onChange={folderId => save({ folderId })}
                disabled={readOnly || updateNote.isPending}
              />
              {!readOnly && note.visibility === 'shared' && (
                <FieldDescription>Mover para uma pasta privada deixa a nota privada.</FieldDescription>
              )}
            </Field>

            <Field>
              <FieldLabel htmlFor={`${ids}-date`}>Nota do dia</FieldLabel>
              <div className="flex items-center gap-2">
                <DatePicker
                  id={`${ids}-date`}
                  className="flex-1"
                  date={note.date ? isoToLocalDate(note.date) : undefined}
                  onSelect={date => save({ date: date ? localDateToIso(date) : null })}
                  placeholder="Sem dia"
                  disabled={readOnly || updateNote.isPending}
                />
                {note.date && !readOnly && (
                  <IconButton icon="x" label="Tirar do dia" variant="ghost" onClick={() => save({ date: null })} />
                )}
              </div>
              <FieldDescription>Com um dia, a nota aparece em Hoje naquela data.</FieldDescription>
            </Field>

            <Field orientation="horizontal">
              <FieldLabel htmlFor={`${ids}-pinned`}>Fixar no topo da pasta</FieldLabel>
              <Switch
                id={`${ids}-pinned`}
                checked={note.pinned}
                onCheckedChange={pinned => save({ pinned })}
                disabled={readOnly || updateNote.isPending}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor={`${ids}-visibility`}>Quem pode ver</FieldLabel>
              <VisibilityField
                id={`${ids}-visibility`}
                value={inPrivateFolder ? 'private' : note.visibility}
                onChange={visibility => save({ visibility })}
                disabled={readOnly || inPrivateFolder || !isCreator || updateNote.isPending}
                hint={visibilityHint}
              />
            </Field>
          </FieldGroup>
        </SheetBody>
      </SheetContent>
    </Sheet>
  )
}
