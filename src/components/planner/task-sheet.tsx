'use client'

import { type FormEvent, useId, useState } from 'react'

import { FolderSelect } from '@/components/planner/folder-select'
import { VisibilityField } from '@/components/planner/visibility-field'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button, IconButton } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/date-picker'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

import {
  type PlannerTaskItem,
  useCreatePlannerTask,
  useDeletePlannerTask,
  usePlannerFolders,
  useUpdatePlannerTask,
} from '@/hooks/use-planner'

import { useSession } from '@/lib/auth-client'
import { type IsoDate, isoToLocalDate, localDateToIso } from '@/lib/planner/iso-date'
import {
  frequencyLabels,
  type PlannerRecurrence,
  type PlannerVisibility,
  type RecurrenceFrequency,
  recurrenceFrequencies,
  weekdayLabels,
} from '@/lib/planner/planner-meta'

export interface TaskDefaults {
  doDate?: IsoDate | null
  dueDate?: IsoDate | null
  folderId?: string | null
}

interface TaskSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  spaceId: string
  /** Tarefa a editar; sem ela, cria uma nova com `defaults`. */
  task?: PlannerTaskItem | null
  defaults?: TaskDefaults
}

const UNIT: Record<RecurrenceFrequency, [string, string]> = {
  daily: ['dia', 'dias'],
  weekly: ['semana', 'semanas'],
  monthly: ['mês', 'meses'],
  yearly: ['ano', 'anos'],
}

/** Criar ou editar tarefa: datas, repetição, pasta, visibilidade e notas. */
export function TaskSheet({ open, onOpenChange, spaceId, task, defaults }: TaskSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent size="lg" onOpenAutoFocus={event => task && event.preventDefault()}>
        {open && (
          <TaskForm
            key={task?.id ?? 'new'}
            spaceId={spaceId}
            task={task ?? null}
            defaults={defaults}
            onDone={() => onOpenChange(false)}
          />
        )}
      </SheetContent>
    </Sheet>
  )
}

function DateField({
  id,
  label,
  description,
  value,
  onChange,
  disabled,
}: {
  id: string
  label: string
  description: string
  value: IsoDate | null
  onChange: (value: IsoDate | null) => void
  disabled?: boolean
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="flex items-center gap-2">
        <DatePicker
          id={id}
          className="flex-1"
          date={value ? isoToLocalDate(value) : undefined}
          onSelect={date => onChange(date ? localDateToIso(date) : null)}
          placeholder="Sem data"
          disabled={disabled}
        />
        {value && !disabled && (
          <IconButton icon="x" label={`Limpar ${label.toLowerCase()}`} variant="ghost" onClick={() => onChange(null)} />
        )}
      </div>
      <FieldDescription>{description}</FieldDescription>
    </Field>
  )
}

function TaskForm({
  spaceId,
  task,
  defaults,
  onDone,
}: {
  spaceId: string
  task: PlannerTaskItem | null
  defaults?: TaskDefaults
  onDone: () => void
}) {
  const ids = useId()
  const { data: session } = useSession()
  const { data: folders = [] } = usePlannerFolders(spaceId)
  const createTask = useCreatePlannerTask()
  const updateTask = useUpdatePlannerTask()
  const deleteTask = useDeletePlannerTask()
  const [confirmDelete, setConfirmDelete] = useState(false)

  const [title, setTitle] = useState(task?.title ?? '')
  const [notes, setNotes] = useState(task?.notes ?? '')
  const [doDate, setDoDate] = useState<IsoDate | null>(task ? task.doDate : (defaults?.doDate ?? null))
  const [dueDate, setDueDate] = useState<IsoDate | null>(task ? task.dueDate : (defaults?.dueDate ?? null))
  const [folderId, setFolderId] = useState<string | null>(task ? task.folderId : (defaults?.folderId ?? null))
  const [frequency, setFrequency] = useState<RecurrenceFrequency | 'none'>(task?.recurrence?.freq ?? 'none')
  const [interval, setIntervalText] = useState(String(task?.recurrence?.interval ?? 1))
  const [weekdays, setWeekdays] = useState<number[]>(task?.recurrence?.weekdays ?? [])

  const folder = folders.find(item => item.id === folderId) ?? null
  const inPrivateFolder = folder?.visibility === 'private'
  const [visibilityChoice, setVisibility] = useState<PlannerVisibility>(
    task?.visibility ??
      (defaults?.folderId ? (folders.find(item => item.id === defaults.folderId)?.visibility ?? 'private') : 'private'),
  )
  const visibility: PlannerVisibility = inPrivateFolder ? 'private' : visibilityChoice

  const readOnly = !!task && !task.canEdit
  const isCreator = !task || task.createdBy === session?.user.id
  const isSaving = createTask.isPending || updateTask.isPending
  const needsDate = frequency !== 'none' && !doDate && !dueDate

  function buildRecurrence(): PlannerRecurrence | null {
    if (frequency === 'none') return null
    return {
      freq: frequency,
      interval: Math.max(1, Math.min(999, Number.parseInt(interval, 10) || 1)),
      ...(frequency === 'weekly' ? { weekdays: weekdays.map(Number) } : {}),
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!title.trim() || needsDate || readOnly) return

    const values = {
      title: title.trim(),
      notes: notes.trim() || null,
      doDate,
      dueDate,
      folderId,
      recurrence: buildRecurrence(),
      ...(isCreator ? { visibility } : {}),
    }

    if (task) {
      updateTask.mutate({ id: task.id, data: values }, { onSuccess: onDone })
    } else {
      createTask.mutate({ spaceId, ...values }, { onSuccess: onDone })
    }
  }

  const visibilityHint = inPrivateFolder
    ? 'Dentro de pasta privada tudo é privado.'
    : !isCreator
      ? 'Só quem criou a tarefa muda quem pode ver.'
      : undefined

  return (
    <form onSubmit={handleSubmit}>
      <SheetHeader>
        <SheetTitle>{task ? (readOnly ? 'Tarefa' : 'Editar tarefa') : 'Nova tarefa'}</SheetTitle>
        <SheetDescription>
          {readOnly ? 'Você só pode ver esta tarefa.' : 'Datas e repetição são opcionais.'}
        </SheetDescription>
      </SheetHeader>

      <SheetBody>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor={`${ids}-title`}>Tarefa</FieldLabel>
            <Input
              id={`${ids}-title`}
              value={title}
              onChange={event => setTitle(event.target.value)}
              placeholder="O que precisa ser feito?"
              maxLength={300}
              autoComplete="off"
              readOnly={readOnly}
              required
            />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <DateField
              id={`${ids}-do`}
              label="Fazer em"
              description="Dia em que aparece em Hoje."
              value={doDate}
              onChange={setDoDate}
              disabled={readOnly}
            />
            <DateField
              id={`${ids}-due`}
              label="Prazo"
              description="Data de entrega, pode ser longe."
              value={dueDate}
              onChange={setDueDate}
              disabled={readOnly}
            />
          </div>

          <Field>
            <FieldLabel htmlFor={`${ids}-repeat`}>Repetir</FieldLabel>
            <Select
              value={frequency}
              onValueChange={value => setFrequency(value as RecurrenceFrequency | 'none')}
              disabled={readOnly}>
              <SelectTrigger id={`${ids}-repeat`} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Não repete</SelectItem>
                {recurrenceFrequencies.map(value => (
                  <SelectItem key={value} value={value}>
                    {frequencyLabels[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {frequency !== 'none' && (
              <div className="flex flex-col gap-3 pt-1">
                <div className="flex items-center gap-2 text-sm">
                  <span>A cada</span>
                  <Input
                    aria-label="Intervalo"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={999}
                    value={interval}
                    onChange={event => setIntervalText(event.target.value)}
                    className="w-20"
                    readOnly={readOnly}
                  />
                  <span>{UNIT[frequency][Number(interval) > 1 ? 1 : 0]}</span>
                </div>
                {frequency === 'weekly' && (
                  <ToggleGroup
                    type="multiple"
                    value={weekdays.map(String)}
                    onValueChange={values => setWeekdays(values.map(Number))}
                    aria-label="Dias da semana"
                    disabled={readOnly}
                    fullWidth>
                    {weekdayLabels.map((label, day) => (
                      <ToggleGroupItem key={label} value={String(day)} className="px-1 capitalize">
                        {label}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                )}
                <FieldDescription className={needsDate ? 'text-error-text' : undefined}>
                  {needsDate
                    ? 'Para repetir, escolha "Fazer em" ou um prazo.'
                    : 'Ao concluir, a próxima ocorrência entra na agenda.'}
                </FieldDescription>
              </div>
            )}
          </Field>

          <Field>
            <FieldLabel htmlFor={`${ids}-folder`}>Pasta</FieldLabel>
            <FolderSelect
              id={`${ids}-folder`}
              folders={folders}
              value={folderId}
              onChange={setFolderId}
              disabled={readOnly}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor={`${ids}-visibility`}>Quem pode ver</FieldLabel>
            <VisibilityField
              id={`${ids}-visibility`}
              value={visibility}
              onChange={setVisibility}
              disabled={readOnly || inPrivateFolder || !isCreator}
              hint={visibilityHint}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor={`${ids}-notes`}>Notas</FieldLabel>
            <Textarea
              id={`${ids}-notes`}
              value={notes}
              onChange={event => setNotes(event.target.value)}
              placeholder="Detalhes, links, contatos..."
              maxLength={5000}
              showCount={false}
              readOnly={readOnly}
            />
          </Field>
        </FieldGroup>
      </SheetBody>

      <SheetFooter>
        <div>
          {task && !readOnly && (
            <Button type="button" variant="ghost" icon="trash" onClick={() => setConfirmDelete(true)}>
              Excluir
            </Button>
          )}
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onDone}>
            {readOnly ? 'Fechar' : 'Cancelar'}
          </Button>
          {!readOnly && (
            <Button type="submit" variant="primary" loading={isSaving} disabled={!title.trim() || needsDate}>
              {isSaving ? 'Salvando' : 'Salvar'}
            </Button>
          )}
        </div>
      </SheetFooter>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent destructive>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir tarefa?</AlertDialogTitle>
            <AlertDialogDescription>
              {task?.recurrence
                ? 'Só esta ocorrência é excluída; as já concluídas da série continuam no histórico.'
                : 'A tarefa sai de todas as listas. Não dá para desfazer.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel />
            <AlertDialogAction
              onClick={() => task && deleteTask.mutate({ id: task.id, spaceId: task.spaceId }, { onSuccess: onDone })}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  )
}
