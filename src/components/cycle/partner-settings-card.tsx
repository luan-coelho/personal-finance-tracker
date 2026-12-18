'use client'

import { type FormEvent, useState } from 'react'

import type { CycleChartWithMembers } from '@/app/db/schemas/cycle-chart-schema'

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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { List, ListItem } from '@/components/ui/list-item'

import { useUpdateCycleChart } from '@/hooks/use-cycle'

/** Quem divide o gráfico. Os dois anotam e editam tudo; só quem criou o gráfico troca o cônjuge. */
export function PartnerSettingsCard({ chart }: { chart: CycleChartWithMembers }) {
  const updateChart = useUpdateCycleChart()
  const [email, setEmail] = useState('')
  const isOwner = chart.role === 'owner'

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = email.trim()
    if (!value) return
    updateChart.mutate({ partnerEmail: value }, { onSuccess: () => setEmail('') })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Quem acompanha o gráfico</CardTitle>
        <CardDescription>Os dois veem, anotam e editam tudo. Ninguém mais tem acesso.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <List className="-mx-2">
          <ListItem
            avatar={{ name: chart.owner.name, src: chart.owner.image ?? undefined }}
            title={chart.owner.name}
            meta={chart.owner.email}
          />
          {chart.partner && (
            <ListItem
              avatar={{ name: chart.partner.name, src: chart.partner.image ?? undefined }}
              title={chart.partner.name}
              meta={chart.partner.email}
              right={
                isOwner ? (
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="sm" disabled={updateChart.isPending}>
                        Remover
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent destructive>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Remover {chart.partner.name} do gráfico?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Essa pessoa deixa de ver e anotar o ciclo. As anotações que ela fez continuam no gráfico.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel />
                        <AlertDialogAction onClick={() => updateChart.mutate({ partnerEmail: null })}>
                          Remover
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                ) : undefined
              }
            />
          )}
        </List>

        {isOwner && (
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <Field>
              <FieldLabel htmlFor="cycle-partner-email">
                {chart.partner ? 'Trocar o cônjuge' : 'Convidar o cônjuge'}
              </FieldLabel>
              <Input
                id="cycle-partner-email"
                type="email"
                autoComplete="off"
                placeholder="E-mail da conta Google"
                value={email}
                disabled={updateChart.isPending}
                onChange={event => setEmail(event.target.value)}
              />
              <FieldDescription>A pessoa precisa ter entrado no app pelo menos uma vez.</FieldDescription>
            </Field>
            <Button
              type="submit"
              variant="outline"
              loading={updateChart.isPending}
              disabled={!email.trim()}
              className="self-start">
              {chart.partner ? 'Trocar' : 'Adicionar'}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  )
}
