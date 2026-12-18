'use client'

import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Textarea } from '@/components/ui/textarea'

import { useCreateCycleChart } from '@/hooks/use-cycle'

import { type BipType, bipTypeMeta, bipTypes } from '@/lib/cycle/cycle-meta'

/** Primeiro acesso: cria o gráfico do casal com o PBI que ela reconhece com a instrutora. */
export function CycleSetup() {
  const createChart = useCreateCycleChart()
  const [bipType, setBipType] = useState<BipType>('dry')
  const [bipDescription, setBipDescription] = useState('')

  function handleCreate() {
    createChart.mutate({ bipType, bipDescription: bipDescription.trim() || undefined })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Comece o gráfico do ciclo</CardTitle>
        <CardDescription>
          Este gráfico não prevê nada pelo calendário: cada dia é avaliado só pelo que você observar e anotar. Se o
          gráfico já foi criado pelo seu cônjuge, peça para incluir o seu e-mail nos ajustes dele.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <Field>
          <FieldLabel asChild>
            <span>Seu Padrão Básico de Infertilidade (PBI)</span>
          </FieldLabel>
          <FieldDescription>
            O padrão que não muda, reconhecido com a sua instrutora. Dá para trocar depois.
          </FieldDescription>
          <RadioGroup value={bipType} onValueChange={value => setBipType(value as BipType)} aria-label="Tipo de PBI">
            {bipTypes.map(type => (
              <FieldLabel key={type} htmlFor={`bip-${type}`}>
                <Field orientation="horizontal">
                  <RadioGroupItem id={`bip-${type}`} value={type} />
                  <div className="flex flex-col gap-0.5">
                    <span className="text-sm font-medium">{bipTypeMeta[type].label}</span>
                    <span className="text-muted-foreground text-[13px] font-normal">
                      {bipTypeMeta[type].description}
                    </span>
                  </div>
                </Field>
              </FieldLabel>
            ))}
          </RadioGroup>
        </Field>

        <Field>
          <FieldLabel htmlFor="bip-description">Como é o seu PBI, nas suas palavras</FieldLabel>
          <Textarea
            id="bip-description"
            maxLength={500}
            placeholder="Ex.: seca, nada sentido e nada visto"
            value={bipDescription}
            onChange={event => setBipDescription(event.target.value)}
          />
        </Field>
      </CardContent>
      <CardFooter>
        <Button variant="primary" loading={createChart.isPending} onClick={handleCreate}>
          {createChart.isPending ? 'Criando' : 'Criar gráfico'}
        </Button>
      </CardFooter>
    </Card>
  )
}
