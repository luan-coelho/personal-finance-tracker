'use client'

import { useEffect, useId } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'

import type { CycleObservation } from '@/app/db/schemas/cycle-observation-schema'
import type { CycleWithBounds } from '@/app/db/schemas/cycle-schema'

import { CycleStamp } from '@/components/cycle/cycle-stamp'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { DatePicker } from '@/components/ui/date-picker'
import { DialogBody, DialogFooter } from '@/components/ui/dialog'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'

import { useCreateCycle, useDeleteCycleObservation, useSaveCycleObservation } from '@/hooks/use-cycle'

import { formatIsoDate, isoToLocalDate, localDateToIso } from '@/lib/cycle/cycle-format'
import {
  type Appearance,
  appearanceMeta,
  appearances,
  type BipType,
  type BleedingLevel,
  bleedingLevels,
  bleedingMeta,
  type DayFactor,
  dayFactorMeta,
  dayFactors,
  type Sensation,
  type Stamp,
  sensationMeta,
  sensations,
  stampMeta,
} from '@/lib/cycle/cycle-meta'
import { diffDays, type IsoDate, suggestIsChange } from '@/lib/cycle/rules'

type ChangeMode = 'auto' | 'yes' | 'no'

interface ObservationFormValues {
  date: IsoDate
  bleeding: BleedingLevel
  sensation: Sensation
  appearance: Appearance
  changeMode: ChangeMode
  intercourse: boolean
  factors: DayFactor[]
  description: string
  notes: string
  /** Nulo: segue a sugestão do app. */
  startsNewCycle: boolean | null
}

export interface ObservationFormProps {
  initialDate: IsoDate
  today: IsoDate
  observations: CycleObservation[]
  cycles: CycleWithBounds[]
  /** PBI padrão do gráfico, para dias antes do primeiro ciclo. */
  defaultBipType: BipType
  onDone: () => void
}

const MENSTRUAL_BLEEDING: ReadonlySet<BleedingLevel> = new Set(['light', 'moderate', 'heavy'])

function valuesFor(date: IsoDate, observation: CycleObservation | undefined): ObservationFormValues {
  return {
    date,
    bleeding: observation?.bleeding ?? 'none',
    sensation: observation?.sensation ?? 'dry',
    appearance: observation?.appearance ?? 'nothing',
    changeMode: observation?.isChange == null ? 'auto' : observation.isChange ? 'yes' : 'no',
    intercourse: observation?.intercourse ?? false,
    factors: (observation?.factors ?? []) as DayFactor[],
    description: observation?.description ?? '',
    notes: observation?.notes ?? '',
    startsNewCycle: null,
  }
}

function findContainingCycle(cycles: CycleWithBounds[], date: IsoDate) {
  return cycles.find(cycle => cycle.startDate <= date && (!cycle.nextStartDate || date < cycle.nextStartDate))
}

/**
 * Sugere abrir um ciclo novo só com base no método: sem nenhum ciclo ainda, ou sangramento
 * a partir do 4º dia após um Ápice confirmado (a menstruação que encerra o ciclo). Nunca por
 * contagem de dias desde a última menstruação.
 */
function suggestsNewCycle(date: IsoDate, bleeding: BleedingLevel, cycles: CycleWithBounds[]) {
  if (!MENSTRUAL_BLEEDING.has(bleeding)) return false
  const cycle = findContainingCycle(cycles, date)
  if (!cycle) return true
  return !!cycle.peakDate && diffDays(cycle.peakDate, date) >= 4
}

function previewStamp(values: ObservationFormValues, isChange: boolean): Stamp {
  if (values.bleeding !== 'none') return 'bleeding'
  if (isChange) return 'fertile'
  return values.sensation === 'dry' && values.appearance === 'nothing' ? 'dry' : 'infertile_flow'
}

interface ChipChoiceProps<T extends string> {
  label: string
  description?: string
  options: readonly T[]
  meta: Record<T, { label: string; description?: string }>
  value: T
  onChange: (value: T) => void
  disabled?: boolean
}

function ChipChoice<T extends string>({
  label,
  description,
  options,
  meta,
  value,
  onChange,
  disabled,
}: ChipChoiceProps<T>) {
  const labelId = useId()

  return (
    <Field>
      <FieldLabel id={labelId} asChild>
        <span>{label}</span>
      </FieldLabel>
      {description && <FieldDescription>{description}</FieldDescription>}
      <fieldset aria-labelledby={labelId} className="m-0 flex min-w-0 flex-wrap gap-2 border-0 p-0">
        {options.map(option => (
          <Chip
            key={option}
            title={meta[option].description}
            selected={value === option}
            disabled={disabled}
            onClick={() => onChange(option)}>
            {meta[option].label}
          </Chip>
        ))}
      </fieldset>
    </Field>
  )
}

/**
 * Registro do dia no Método de Ovulação Billings: a característica mais fértil sentida e vista
 * durante o dia, anotada à noite. A mudança no PBI vem sugerida e ela pode trocar.
 */
export function ObservationForm({
  initialDate,
  today,
  observations,
  cycles,
  defaultBipType,
  onDone,
}: ObservationFormProps) {
  const saveObservation = useSaveCycleObservation()
  const deleteObservation = useDeleteCycleObservation()
  const createCycle = useCreateCycle()
  const isSaving = saveObservation.isPending || createCycle.isPending

  const findObservation = (date: IsoDate) => observations.find(observation => observation.date === date)

  const form = useForm<ObservationFormValues>({
    defaultValues: valuesFor(initialDate, findObservation(initialDate)),
  })
  const values = useWatch({ control: form.control }) as ObservationFormValues
  const date = values.date

  const existing = findObservation(date)
  const existingId = existing?.id

  // Trocar a data carrega a anotação daquele dia, se já houver.
  // biome-ignore lint/correctness/useExhaustiveDependencies: recarrega só quando a data (ou a anotação dela) muda.
  useEffect(() => {
    form.reset(valuesFor(date, findObservation(date)))
  }, [date, existingId])

  const cycle = findContainingCycle(cycles, date)
  const bipType = cycle?.bipType ?? defaultBipType
  const suggestedChange = suggestIsChange(values, bipType)
  const isChange = values.changeMode === 'auto' ? suggestedChange : values.changeMode === 'yes'
  const stamp = previewStamp(values, isChange)

  const isCycleStart = cycles.some(item => item.startDate === date)
  const canStartCycle = MENSTRUAL_BLEEDING.has(values.bleeding) && !isCycleStart
  const startsNewCycle = canStartCycle && (values.startsNewCycle ?? suggestsNewCycle(date, values.bleeding, cycles))

  async function handleSubmit(formValues: ObservationFormValues) {
    if (startsNewCycle) {
      await createCycle.mutateAsync({ startDate: formValues.date })
    }
    await saveObservation.mutateAsync({
      date: formValues.date,
      bleeding: formValues.bleeding,
      sensation: formValues.sensation,
      appearance: formValues.appearance,
      isChange: formValues.changeMode === 'auto' ? null : formValues.changeMode === 'yes',
      intercourse: formValues.intercourse,
      factors: formValues.factors,
      description: formValues.description.trim() || null,
      notes: formValues.notes.trim() || null,
    })
    onDone()
  }

  async function handleDelete() {
    await deleteObservation.mutateAsync(date)
    onDone()
  }

  function toggleFactor(factor: DayFactor) {
    const current = form.getValues('factors')
    form.setValue('factors', current.includes(factor) ? current.filter(item => item !== factor) : [...current, factor])
  }

  return (
    <form onSubmit={form.handleSubmit(handleSubmit)}>
      <DialogBody className="gap-6">
        <p className="text-muted-foreground -mt-2 text-[13px]">
          Anote à noite a característica mais fértil que sentiu e viu durante o dia.
        </p>

        <FieldGroup className="gap-6">
          <Field>
            <FieldLabel htmlFor="cycle-observation-date">Dia</FieldLabel>
            <Controller
              control={form.control}
              name="date"
              render={({ field }) => (
                <DatePicker
                  id="cycle-observation-date"
                  date={isoToLocalDate(field.value)}
                  toDate={isoToLocalDate(today)}
                  showNavigation
                  disabled={isSaving}
                  onSelect={selected => selected && field.onChange(localDateToIso(selected))}
                />
              )}
            />
            {existing && (
              <FieldDescription>Este dia já tem anotação: as mudanças substituem a anterior.</FieldDescription>
            )}
          </Field>

          <ChipChoice
            label="Sangramento"
            options={bleedingLevels}
            meta={bleedingMeta}
            value={values.bleeding}
            disabled={isSaving}
            onChange={value => form.setValue('bleeding', value)}
          />

          {canStartCycle && (
            <Field orientation="horizontal">
              <Switch
                id="cycle-observation-new-cycle"
                checked={startsNewCycle}
                disabled={isSaving}
                onCheckedChange={checked => form.setValue('startsNewCycle', checked)}
              />
              <div className="flex flex-col gap-0.5">
                <FieldLabel htmlFor="cycle-observation-new-cycle">1º dia da menstruação</FieldLabel>
                <FieldDescription>Começa um novo ciclo em {formatIsoDate(date)}.</FieldDescription>
              </div>
            </Field>
          )}
          {isCycleStart && <FieldDescription>Este é o 1º dia de um ciclo.</FieldDescription>}

          <ChipChoice
            label="Sensação na vulva"
            options={sensations}
            meta={sensationMeta}
            value={values.sensation}
            disabled={isSaving}
            onChange={value => form.setValue('sensation', value)}
          />

          <ChipChoice
            label="O que viu"
            options={appearances}
            meta={appearanceMeta}
            value={values.appearance}
            disabled={isSaving}
            onChange={value => form.setValue('appearance', value)}
          />

          <Field>
            <FieldLabel asChild>
              <span>Mudou em relação ao seu PBI?</span>
            </FieldLabel>
            <FieldDescription>
              Sugestão do app: {suggestedChange ? 'houve mudança' : 'igual ao PBI'}. Se você percebeu diferente,
              escolha.
            </FieldDescription>
            <Controller
              control={form.control}
              name="changeMode"
              render={({ field }) => (
                <ToggleGroup
                  type="single"
                  fullWidth
                  aria-label="Mudança no PBI"
                  value={field.value}
                  disabled={isSaving}
                  onValueChange={value => field.onChange(value as ChangeMode)}>
                  <ToggleGroupItem value="auto">Sugestão</ToggleGroupItem>
                  <ToggleGroupItem value="yes">Mudou</ToggleGroupItem>
                  <ToggleGroupItem value="no">Igual ao PBI</ToggleGroupItem>
                </ToggleGroup>
              )}
            />
          </Field>

          <div className="bg-muted flex items-center gap-3 rounded-md px-4 py-3">
            <CycleStamp stamp={stamp} intercourse={values.intercourse} />
            <div className="flex min-w-0 flex-col">
              <span className="text-sm font-medium">{stampMeta[stamp].label}</span>
              <span className="text-muted-foreground text-xs">
                Selo provável. No gráfico ele também considera os dias anteriores e o Ápice.
              </span>
            </div>
          </div>

          <Field orientation="horizontal">
            <Controller
              control={form.control}
              name="intercourse"
              render={({ field }) => (
                <Switch
                  id="cycle-observation-intercourse"
                  checked={field.value}
                  disabled={isSaving}
                  onCheckedChange={field.onChange}
                />
              )}
            />
            <FieldLabel htmlFor="cycle-observation-intercourse">Houve relação neste dia</FieldLabel>
          </Field>

          <Field>
            <FieldLabel asChild>
              <span>Algo diferente no dia?</span>
            </FieldLabel>
            <FieldDescription>Sono, estresse, doença e viagens podem mexer no ciclo.</FieldDescription>
            <fieldset aria-label="Fatores do dia" className="m-0 flex min-w-0 flex-wrap gap-2 border-0 p-0">
              {dayFactors.map(factor => (
                <Chip
                  key={factor}
                  selected={values.factors.includes(factor)}
                  disabled={isSaving}
                  onClick={() => toggleFactor(factor)}>
                  {dayFactorMeta[factor].label}
                </Chip>
              ))}
            </fieldset>
          </Field>

          <Field>
            <FieldLabel htmlFor="cycle-observation-description">Nas suas palavras</FieldLabel>
            <Textarea
              id="cycle-observation-description"
              maxLength={500}
              placeholder="Como sentiu e o que viu hoje"
              disabled={isSaving}
              {...form.register('description')}
              value={values.description}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="cycle-observation-notes">Notas</FieldLabel>
            <Textarea
              id="cycle-observation-notes"
              maxLength={1000}
              placeholder="Outras anotações para você ou a instrutora"
              disabled={isSaving}
              {...form.register('notes')}
              value={values.notes}
            />
          </Field>
        </FieldGroup>
      </DialogBody>

      <DialogFooter className={existing ? 'sm:justify-between' : undefined}>
        {existing && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button type="button" variant="ghost" icon="trash" disabled={isSaving} className="max-sm:flex-none!">
                <span className="max-sm:sr-only">Excluir</span>
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent destructive>
              <AlertDialogHeader>
                <AlertDialogTitle>Excluir a anotação de {formatIsoDate(date)}?</AlertDialogTitle>
                <AlertDialogDescription>O dia volta a aparecer sem observação no gráfico.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel />
                <AlertDialogAction onClick={handleDelete}>Excluir</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
        <div className="flex gap-2 max-sm:contents">
          <Button type="button" variant="outline" onClick={onDone} disabled={isSaving}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" loading={isSaving}>
            {isSaving ? 'Salvando' : 'Salvar observação'}
          </Button>
        </div>
      </DialogFooter>
    </form>
  )
}
