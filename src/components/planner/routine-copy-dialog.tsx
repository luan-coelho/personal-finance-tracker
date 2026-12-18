'use client'

import { type FormEvent, useId, useState } from 'react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

import { type PlannerRoutineEntry, useCopyPlannerRoutineDay } from '@/hooks/use-planner'

import { weekdayLabels } from '@/lib/planner/planner-meta'
import { weekdayNames } from '@/lib/planner/routine'

interface RoutineCopyDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  spaceId: string
  /** Dia aberto na tela: é a origem se tiver itens; vazio, é o destino. */
  weekday: number
  items: PlannerRoutineEntry[]
}

/** Copia um dia da rotina para outros, que ficam iguais a ele. */
export function RoutineCopyDialog({ open, onOpenChange, ...props }: RoutineCopyDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>{open && <RoutineCopyForm {...props} onDone={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  )
}

function RoutineCopyForm({
  spaceId,
  weekday,
  items,
  onDone,
}: Omit<RoutineCopyDialogProps, 'open' | 'onOpenChange'> & { onDone: () => void }) {
  const ids = useId()
  const copyDay = useCopyPlannerRoutineDay()
  const filledDays = weekdayNames.map((_, day) => day).filter(day => items.some(item => item.weekdays.includes(day)))
  const startsHere = filledDays.includes(weekday)

  const [from, setFrom] = useState(startsHere ? weekday : (filledDays[0] ?? weekday))
  const [to, setTo] = useState<number[]>(startsHere ? [] : [weekday])

  const targets = to.filter(day => day !== from).sort((a, b) => a - b)
  const replaced = targets.filter(day => filledDays.includes(day))

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (targets.length === 0) return
    copyDay.mutate({ spaceId, from, to: targets }, { onSuccess: onDone })
  }

  return (
    <form onSubmit={handleSubmit}>
      <DialogHeader>
        <DialogTitle>Copiar dia</DialogTitle>
        <DialogDescription>Os dias escolhidos ficam iguais ao de origem.</DialogDescription>
      </DialogHeader>
      <DialogBody>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor={`${ids}-from`}>Copiar de</FieldLabel>
            <Select value={String(from)} onValueChange={value => setFrom(Number(value))}>
              <SelectTrigger id={`${ids}-from`} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {filledDays.map(day => (
                  <SelectItem key={day} value={String(day)}>
                    {weekdayNames[day]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor={`${ids}-to`}>Para</FieldLabel>
            <ToggleGroup
              id={`${ids}-to`}
              type="multiple"
              value={targets.map(String)}
              onValueChange={values => setTo(values.map(Number))}
              aria-label="Dias de destino"
              fullWidth>
              {weekdayLabels.map((label, day) => (
                <ToggleGroupItem
                  key={label}
                  value={String(day)}
                  aria-label={weekdayNames[day]}
                  disabled={day === from}
                  className="px-1 capitalize">
                  {label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            {replaced.length > 0 && (
              <FieldDescription className="text-warning-text">
                {`Já ${replaced.length > 1 ? 'têm' : 'tem'} rotina e ${replaced.length > 1 ? 'serão substituídos' : 'será substituído'}: ${replaced.map(day => weekdayNames[day].toLowerCase()).join(', ')}.`}
              </FieldDescription>
            )}
          </Field>
        </FieldGroup>
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" variant="primary" loading={copyDay.isPending} disabled={targets.length === 0}>
          {copyDay.isPending ? 'Copiando' : replaced.length > 0 ? 'Substituir e copiar' : 'Copiar'}
        </Button>
      </DialogFooter>
    </form>
  )
}
