'use client'

import { useEffect, useState } from 'react'

import type { CycleChartWithMembers } from '@/app/db/schemas/cycle-chart-schema'
import type { CycleWithBounds } from '@/app/db/schemas/cycle-schema'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Textarea } from '@/components/ui/textarea'

import { useUpdateCycle, useUpdateCycleChart } from '@/hooks/use-cycle'

import { type BipType, bipTypeMeta, bipTypes } from '@/lib/cycle/cycle-meta'

interface BipSettingsCardProps {
  chart: CycleChartWithMembers
  currentCycle: CycleWithBounds | undefined
}

/** PBI padrão do gráfico. Cada ciclo novo copia este padrão; o ciclo atual muda só se ela marcar. */
export function BipSettingsCard({ chart, currentCycle }: BipSettingsCardProps) {
  const updateChart = useUpdateCycleChart()
  const updateCycle = useUpdateCycle()
  const [bipType, setBipType] = useState<BipType>(chart.bipType)
  const [bipDescription, setBipDescription] = useState(chart.bipDescription ?? '')
  const [applyToCurrent, setApplyToCurrent] = useState(true)

  useEffect(() => {
    setBipType(chart.bipType)
    setBipDescription(chart.bipDescription ?? '')
  }, [chart.bipType, chart.bipDescription])

  const isSaving = updateChart.isPending || updateCycle.isPending
  const description = bipDescription.trim() || null
  const isDirty = bipType !== chart.bipType || description !== (chart.bipDescription ?? null)

  async function handleSave() {
    await updateChart.mutateAsync({ bipType, bipDescription: description })
    if (applyToCurrent && currentCycle) {
      await updateCycle.mutateAsync({ id: currentCycle.id, data: { bipType, bipDescription: description } })
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Padrão Básico de Infertilidade (PBI)</CardTitle>
        <CardDescription>
          O padrão que não muda, reconhecido com a sua instrutora. É a partir dele que o app sugere se houve mudança.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <RadioGroup value={bipType} onValueChange={value => setBipType(value as BipType)} aria-label="Tipo de PBI">
          {bipTypes.map(type => (
            <FieldLabel key={type} htmlFor={`settings-bip-${type}`}>
              <Field orientation="horizontal">
                <RadioGroupItem id={`settings-bip-${type}`} value={type} disabled={isSaving} />
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium">{bipTypeMeta[type].label}</span>
                  <span className="text-muted-foreground text-[13px] font-normal">{bipTypeMeta[type].description}</span>
                </div>
              </Field>
            </FieldLabel>
          ))}
        </RadioGroup>

        <Field>
          <FieldLabel htmlFor="settings-bip-description">Como é o seu PBI, nas suas palavras</FieldLabel>
          <Textarea
            id="settings-bip-description"
            maxLength={500}
            disabled={isSaving}
            value={bipDescription}
            onChange={event => setBipDescription(event.target.value)}
          />
        </Field>

        {currentCycle && (
          <Field orientation="horizontal">
            <Checkbox
              id="settings-bip-current"
              checked={applyToCurrent}
              disabled={isSaving}
              onCheckedChange={checked => setApplyToCurrent(checked === true)}
            />
            <div className="flex flex-col gap-0.5">
              <FieldLabel htmlFor="settings-bip-current">Aplicar também ao ciclo atual</FieldLabel>
              <FieldDescription>Sem marcar, vale a partir do próximo ciclo.</FieldDescription>
            </div>
          </Field>
        )}
      </CardContent>
      <CardFooter>
        <Button variant="primary" loading={isSaving} disabled={!isDirty} onClick={handleSave}>
          Salvar PBI
        </Button>
      </CardFooter>
    </Card>
  )
}
