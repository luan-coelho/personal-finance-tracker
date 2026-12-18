'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import type {
  CreateCycleChartValues,
  CycleChartWithMembers,
  UpdateCycleChartValues,
} from '@/app/db/schemas/cycle-chart-schema'
import type { CycleObservation, UpsertCycleObservationValues } from '@/app/db/schemas/cycle-observation-schema'
import type { CreateCycleValues, CycleWithBounds, UpdateCycleValues } from '@/app/db/schemas/cycle-schema'

import { routes } from '@/lib/routes'

/** Chaves do módulo Ciclo. Tudo cabe sob `['cycle']`, invalidado junto quando o gráfico muda. */
export const cycleKeys = {
  all: ['cycle'] as const,
  chart: () => [...cycleKeys.all, 'chart'] as const,
  cycles: () => [...cycleKeys.all, 'cycles'] as const,
  observations: () => [...cycleKeys.all, 'observations'] as const,
}

export async function requestJson<T>(
  url: string,
  init?: RequestInit,
  fallbackError = 'Erro ao comunicar com o servidor',
) {
  const response = await fetch(url, {
    ...init,
    headers: init?.body ? { 'Content-Type': 'application/json', ...init.headers } : init?.headers,
  })
  const body = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(body?.error || fallbackError)
  }
  return body as T
}

function handleMutationError(error: Error) {
  toast.error(error.message)
}

/** Gráfico do casal; `null` quando quem está logado ainda não participa de nenhum. */
export function useCycleChart() {
  return useQuery({
    queryKey: cycleKeys.chart(),
    queryFn: async () => {
      const { chart } = await requestJson<{ chart: CycleChartWithMembers | null }>(
        routes.api.cycle.chart,
        undefined,
        'Erro ao buscar o gráfico do ciclo',
      )
      return chart
    },
  })
}

export function useCreateCycleChart() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateCycleChartValues) =>
      requestJson<{ chart: CycleChartWithMembers }>(routes.api.cycle.chart, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    onSuccess: ({ chart }) => {
      queryClient.setQueryData(cycleKeys.chart(), chart)
      toast.success('Gráfico criado!')
    },
    onError: handleMutationError,
  })
}

export function useUpdateCycleChart() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: UpdateCycleChartValues) =>
      requestJson<{ chart: CycleChartWithMembers }>(routes.api.cycle.chart, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    onSuccess: ({ chart }) => {
      queryClient.setQueryData(cycleKeys.chart(), chart)
      toast.success('Gráfico atualizado!')
    },
    onError: handleMutationError,
  })
}

/** Ciclos do mais recente ao mais antigo, cada um com o dia 1 do seguinte. */
export function useCycles(enabled = true) {
  return useQuery({
    queryKey: cycleKeys.cycles(),
    queryFn: () => requestJson<CycleWithBounds[]>(routes.api.cycle.cycles, undefined, 'Erro ao buscar os ciclos'),
    enabled,
  })
}

export function useCreateCycle() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: CreateCycleValues) =>
      requestJson<CycleWithBounds>(routes.api.cycle.cycles, { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cycleKeys.cycles() })
      toast.success('Novo ciclo iniciado!')
    },
    onError: handleMutationError,
  })
}

export function useUpdateCycle() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateCycleValues }) =>
      requestJson<CycleWithBounds>(routes.api.cycle.cycleById(id), { method: 'PATCH', body: JSON.stringify(data) }),
    onSuccess: updated => {
      queryClient.setQueryData<CycleWithBounds[]>(cycleKeys.cycles(), cycles =>
        cycles?.map(cycle => (cycle.id === updated.id ? updated : cycle)),
      )
      queryClient.invalidateQueries({ queryKey: cycleKeys.cycles() })
    },
    onError: handleMutationError,
  })
}

export function useDeleteCycle() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => requestJson<{ success: true }>(routes.api.cycle.cycleById(id), { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: cycleKeys.cycles() })
      toast.success('Ciclo excluído')
    },
    onError: handleMutationError,
  })
}

/** Todas as observações do gráfico (poucas centenas por ano), em ordem de data. */
export function useCycleObservations(enabled = true) {
  return useQuery({
    queryKey: cycleKeys.observations(),
    queryFn: () =>
      requestJson<CycleObservation[]>(routes.api.cycle.observations, undefined, 'Erro ao buscar as observações'),
    enabled,
  })
}

/** Grava a observação do dia já na tela (otimista) e confirma com o servidor. */
export function useSaveCycleObservation() {
  const queryClient = useQueryClient()
  const key = cycleKeys.observations()

  return useMutation({
    mutationFn: (data: UpsertCycleObservationValues) =>
      requestJson<CycleObservation>(routes.api.cycle.observations, { method: 'PUT', body: JSON.stringify(data) }),
    onMutate: async data => {
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<CycleObservation[]>(key)
      queryClient.setQueryData<CycleObservation[]>(key, observations => {
        const current = observations ?? []
        const existing = current.find(observation => observation.date === data.date)
        const optimistic: CycleObservation = {
          id: existing?.id ?? `optimistic-${data.date}`,
          chartId: existing?.chartId ?? '',
          createdBy: existing?.createdBy ?? null,
          updatedBy: existing?.updatedBy ?? null,
          createdAt: existing?.createdAt ?? new Date(),
          updatedAt: new Date(),
          ...data,
          description: data.description ?? null,
          notes: data.notes ?? null,
        }
        return [...current.filter(observation => observation.date !== data.date), optimistic].sort((a, b) =>
          a.date.localeCompare(b.date),
        )
      })
      return { previous }
    },
    onError: (error: Error, _data, context) => {
      queryClient.setQueryData(key, context?.previous)
      handleMutationError(error)
    },
    onSuccess: () => {
      toast.success('Observação salva')
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: key })
    },
  })
}

export function useDeleteCycleObservation() {
  const queryClient = useQueryClient()
  const key = cycleKeys.observations()

  return useMutation({
    mutationFn: (date: string) =>
      requestJson<{ success: true }>(routes.api.cycle.observationByDate(date), { method: 'DELETE' }),
    onMutate: async date => {
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<CycleObservation[]>(key)
      queryClient.setQueryData<CycleObservation[]>(key, observations =>
        observations?.filter(observation => observation.date !== date),
      )
      return { previous }
    },
    onError: (error: Error, _date, context) => {
      queryClient.setQueryData(key, context?.previous)
      handleMutationError(error)
    },
    onSuccess: () => {
      toast.success('Observação excluída')
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: key })
    },
  })
}

/**
 * Tudo que as telas do Ciclo precisam: gráfico, ciclos, observações e o ciclo em andamento.
 * Ciclos e observações só são buscados depois que se sabe que há gráfico.
 */
export function useCycleData() {
  const chartQuery = useCycleChart()
  const hasChart = !!chartQuery.data
  const cyclesQuery = useCycles(hasChart)
  const observationsQuery = useCycleObservations(hasChart)

  const queries = hasChart ? [chartQuery, cyclesQuery, observationsQuery] : [chartQuery]

  return {
    chart: chartQuery.data ?? null,
    cycles: cyclesQuery.data ?? [],
    observations: observationsQuery.data ?? [],
    isLoading: queries.some(query => query.isPending),
    isError: queries.some(query => query.isError && !query.data),
    refetch: () => {
      for (const query of queries) query.refetch()
    },
  }
}

/** Ciclo que contém a data (lista do mais recente ao mais antigo). */
export function findCycleForDate(cycles: CycleWithBounds[], date: string) {
  return cycles.find(cycle => cycle.startDate <= date && (!cycle.nextStartDate || date < cycle.nextStartDate))
}
