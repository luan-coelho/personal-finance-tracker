'use client'

import { type FormEvent, useId, useState } from 'react'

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
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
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
  type PlannerRoutineEntry,
  useCreatePlannerRoutineItem,
  useDeletePlannerRoutineItem,
  useUpdatePlannerRoutineItem,
} from '@/hooks/use-planner'

import { weekdayLabels } from '@/lib/planner/planner-meta'
import { describeWeekdays, formatMinute, parseMinute, weekdayNames } from '@/lib/planner/routine'

interface RoutineItemSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  spaceId: string
  /** Dia aberto na tela: vem marcado no item novo e é o "só neste dia" da edição. */
  weekday: number
  /** Item a editar; sem ele, cria um novo. */
  item?: PlannerRoutineEntry | null
}

/** Criar ou editar item da rotina: horário, dias da semana e notas. */
export function RoutineItemSheet({ open, onOpenChange, ...props }: RoutineItemSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent size="lg" onOpenAutoFocus={event => props.item && event.preventDefault()}>
        {open && <RoutineItemForm key={props.item?.id ?? 'new'} {...props} onDone={() => onOpenChange(false)} />}
      </SheetContent>
    </Sheet>
  )
}

function RoutineItemForm({
  spaceId,
  weekday,
  item,
  onDone,
}: Omit<RoutineItemSheetProps, 'open' | 'onOpenChange'> & { onDone: () => void }) {
  const ids = useId()
  const createItem = useCreatePlannerRoutineItem()
  const updateItem = useUpdatePlannerRoutineItem()
  const deleteItem = useDeletePlannerRoutineItem()
  const [confirmDelete, setConfirmDelete] = useState(false)

  const [title, setTitle] = useState(item?.title ?? '')
  const [notes, setNotes] = useState(item?.notes ?? '')
  const [start, setStart] = useState(item ? formatMinute(item.startMinute) : '')
  const [end, setEnd] = useState(item && item.endMinute !== null ? formatMinute(item.endMinute) : '')
  const [weekdays, setWeekdays] = useState<number[]>(item?.weekdays ?? [weekday])
  const [scope, setScope] = useState<'all' | 'day'>('all')

  const startMinute = parseMinute(start)
  const endMinute = end ? parseMinute(end) : null
  const sameTime = startMinute !== null && startMinute === endMinute
  const nextDay = startMinute !== null && endMinute !== null && endMinute < startMinute

  const hasManyDays = !!item && item.weekdays.length > 1
  const onlyThisDay = hasManyDays && scope === 'day'
  const dayName = weekdayNames[weekday].toLowerCase()
  const isSaving = createItem.isPending || updateItem.isPending
  const isValid = !!title.trim() && startMinute !== null && !sameTime && (onlyThisDay || weekdays.length > 0)

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!isValid || startMinute === null) return

    const values = { title: title.trim(), notes: notes.trim() || null, startMinute, endMinute }
    if (!item) {
      createItem.mutate({ spaceId, ...values, weekdays }, { onSuccess: onDone })
      return
    }
    updateItem.mutate(
      {
        id: item.id,
        spaceId,
        data: onlyThisDay ? { ...values, weekdays: [weekday], onlyWeekday: weekday } : { ...values, weekdays },
      },
      { onSuccess: onDone },
    )
  }

  function handleDelete() {
    if (!item) return
    deleteItem.mutate({ id: item.id, spaceId, ...(onlyThisDay ? { onlyWeekday: weekday } : {}) }, { onSuccess: onDone })
  }

  return (
    <form onSubmit={handleSubmit}>
      <SheetHeader>
        <SheetTitle>{item ? 'Editar item da rotina' : 'Novo item da rotina'}</SheetTitle>
        <SheetDescription>Um horário que se repete toda semana nos dias escolhidos.</SheetDescription>
      </SheetHeader>

      <SheetBody>
        <FieldGroup>
          {hasManyDays && (
            <Field>
              <FieldLabel htmlFor={`${ids}-scope`}>Aplicar em</FieldLabel>
              <ToggleGroup
                id={`${ids}-scope`}
                type="single"
                value={scope}
                onValueChange={value => setScope(value as 'all' | 'day')}
                aria-label="Aplicar em"
                fullWidth>
                <ToggleGroupItem value="all">Todos os dias dele</ToggleGroupItem>
                <ToggleGroupItem value="day">Só {dayName}</ToggleGroupItem>
              </ToggleGroup>
              <FieldDescription>
                {onlyThisDay
                  ? 'Os outros dias continuam como estão.'
                  : `Vale para: ${describeWeekdays(item.weekdays, weekdayLabels).toLowerCase()}.`}
              </FieldDescription>
            </Field>
          )}

          <Field>
            <FieldLabel htmlFor={`${ids}-title`}>O que fazer</FieldLabel>
            <Input
              id={`${ids}-title`}
              value={title}
              onChange={event => setTitle(event.target.value)}
              placeholder="Ex.: Treinar, Tomar café, Rezar o terço"
              maxLength={200}
              autoComplete="off"
              required
            />
          </Field>

          <div className="grid grid-cols-2 items-start gap-5">
            <Field>
              <FieldLabel htmlFor={`${ids}-start`}>Início</FieldLabel>
              <Input
                id={`${ids}-start`}
                type="time"
                value={start}
                onChange={event => setStart(event.target.value)}
                required
              />
            </Field>
            <Field>
              <FieldLabel htmlFor={`${ids}-end`}>Fim (opcional)</FieldLabel>
              <div className="flex items-center gap-2">
                <Input
                  id={`${ids}-end`}
                  type="time"
                  value={end}
                  onChange={event => setEnd(event.target.value)}
                  aria-invalid={sameTime || undefined}
                  aria-describedby={sameTime || nextDay ? `${ids}-end-hint` : undefined}
                />
                {end && <IconButton icon="x" label="Limpar fim" variant="ghost" onClick={() => setEnd('')} />}
              </div>
              {(sameTime || nextDay) && (
                <FieldDescription id={`${ids}-end-hint`} className={sameTime ? 'text-error-text' : undefined}>
                  {sameTime ? 'O fim precisa ser diferente do início.' : 'Termina no dia seguinte.'}
                </FieldDescription>
              )}
            </Field>
          </div>

          {!onlyThisDay && (
            <Field>
              <FieldLabel htmlFor={`${ids}-weekdays`}>Dias da semana</FieldLabel>
              <ToggleGroup
                id={`${ids}-weekdays`}
                type="multiple"
                value={weekdays.map(String)}
                onValueChange={values => setWeekdays(values.map(Number))}
                aria-label="Dias da semana"
                fullWidth>
                {weekdayLabels.map((label, day) => (
                  <ToggleGroupItem
                    key={label}
                    value={String(day)}
                    aria-label={weekdayNames[day]}
                    className="px-1 capitalize">
                    {label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              {weekdays.length === 0 && (
                <FieldDescription className="text-error-text">Escolha ao menos um dia.</FieldDescription>
              )}
            </Field>
          )}

          <Field>
            <FieldLabel htmlFor={`${ids}-notes`}>Notas</FieldLabel>
            <Textarea
              id={`${ids}-notes`}
              value={notes}
              onChange={event => setNotes(event.target.value)}
              placeholder="Detalhes que ajudam na hora"
              maxLength={2000}
              showCount={false}
            />
          </Field>
        </FieldGroup>
      </SheetBody>

      <SheetFooter>
        <div>
          {item && (
            <Button type="button" variant="ghost" icon="trash" onClick={() => setConfirmDelete(true)}>
              Excluir
            </Button>
          )}
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onDone}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" loading={isSaving} disabled={!isValid}>
            {isSaving ? 'Salvando' : 'Salvar'}
          </Button>
        </div>
      </SheetFooter>

      {item && (
        <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
          <AlertDialogContent destructive>
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir da rotina?</AlertDialogTitle>
              <AlertDialogDescription>
                {onlyThisDay
                  ? `"${item.title}" sai só de ${dayName}; os outros dias continuam como estão.`
                  : hasManyDays
                    ? `"${item.title}" sai de todos os dias dele (${describeWeekdays(item.weekdays, weekdayLabels).toLowerCase()}). Para tirar de um dia só, cancele e escolha "Só ${dayName}" em "Aplicar em".`
                    : `"${item.title}" sai da rotina. Não dá para desfazer.`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel />
              <AlertDialogAction onClick={handleDelete}>Excluir</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </form>
  )
}
