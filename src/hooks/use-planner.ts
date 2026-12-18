'use client'

import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import type {
  CreatePlannerFolderValues,
  PlannerFolder,
  UpdatePlannerFolderValues,
} from '@/app/db/schemas/planner-folder-schema'
import type {
  CreatePlannerNoteValues,
  PlannerNote,
  PlannerNoteSummary,
  UpdatePlannerNoteValues,
} from '@/app/db/schemas/planner-note-schema'
import type {
  CopyPlannerRoutineDayValues,
  CreatePlannerRoutineItemValues,
  PlannerRoutine,
  PlannerRoutineItem,
  UpdatePlannerRoutineItemValues,
  UpdatePlannerRoutineValues,
} from '@/app/db/schemas/planner-routine-schema'
import type {
  CreatePlannerTaskValues,
  PlannerTask,
  UpdatePlannerTaskValues,
} from '@/app/db/schemas/planner-task-schema'

import { requestJson } from '@/hooks/use-cycle'
import { useSelectedSpace } from '@/hooks/use-selected-space'

import type { IsoDate } from '@/lib/planner/iso-date'
import { todayIso } from '@/lib/planner/iso-date'
import { routes } from '@/lib/routes'

/** Como os registros chegam pela API: datas como texto e a permissão de quem pediu. */
type Json<T> = { [K in keyof T]: T[K] extends Date ? string : T[K] extends Date | null ? string | null : T[K] }
type WithCanEdit<T> = Json<T> & { canEdit: boolean }

export type PlannerFolderItem = WithCanEdit<PlannerFolder>
export type PlannerNoteItem = WithCanEdit<PlannerNoteSummary>
export type PlannerNoteDetail = WithCanEdit<PlannerNote>
export type PlannerTaskItem = WithCanEdit<PlannerTask>
export type PlannerRoutineEntry = Json<PlannerRoutineItem>
export type PlannerRoutineView = WithCanEdit<PlannerRoutine> & { ownerName: string; items: PlannerRoutineEntry[] }

/** `null` = "Sem pasta". */
export type FolderFilter = string | null

/**
 * Chaves do Planner. Tudo de um espaço fica sob `['planner', spaceId]`; a nota aberta no editor,
 * sob `['planner', 'note', id]`.
 */
export const plannerKeys = {
  all: ['planner'] as const,
  space: (spaceId: string) => [...plannerKeys.all, spaceId] as const,
  folders: (spaceId: string) => [...plannerKeys.space(spaceId), 'folders'] as const,
  notes: (spaceId: string) => [...plannerKeys.space(spaceId), 'notes'] as const,
  notesByDate: (spaceId: string, date: IsoDate) => [...plannerKeys.notes(spaceId), 'date', date] as const,
  notesByFolder: (spaceId: string, folderId: FolderFilter) =>
    [...plannerKeys.notes(spaceId), 'folder', folderId ?? 'none'] as const,
  note: (id: string) => [...plannerKeys.all, 'note', id] as const,
  tasks: (spaceId: string) => [...plannerKeys.space(spaceId), 'tasks'] as const,
  tasksByDate: (spaceId: string, date: IsoDate) => [...plannerKeys.tasks(spaceId), 'date', date] as const,
  tasksOpen: (spaceId: string) => [...plannerKeys.tasks(spaceId), 'open'] as const,
  tasksByFolder: (spaceId: string, folderId: FolderFilter) =>
    [...plannerKeys.tasks(spaceId), 'folder', folderId ?? 'none'] as const,
  routines: (spaceId: string) => [...plannerKeys.space(spaceId), 'routines'] as const,
  search: (spaceId: string, query: string) => [...plannerKeys.space(spaceId), 'search', query] as const,
}

function handleMutationError(error: Error) {
  toast.error(error.message)
}

function withQuery(base: string, params: Record<string, string>) {
  return `${base}?${new URLSearchParams(params).toString()}`
}

function folderParam(folderId: FolderFilter) {
  return folderId ?? 'none'
}

/** Espaço do Planner: o mesmo selecionado na barra lateral. */
export function usePlannerSpaceId() {
  const { selectedSpaceId, isLoading } = useSelectedSpace()
  return { spaceId: selectedSpaceId, isLoading }
}

function invalidateTasks(queryClient: QueryClient, spaceId: string) {
  queryClient.invalidateQueries({ queryKey: plannerKeys.tasks(spaceId) })
  queryClient.invalidateQueries({ queryKey: [...plannerKeys.space(spaceId), 'search'] })
}

function invalidateNotes(queryClient: QueryClient, spaceId: string) {
  queryClient.invalidateQueries({ queryKey: plannerKeys.notes(spaceId) })
  queryClient.invalidateQueries({ queryKey: [...plannerKeys.space(spaceId), 'search'] })
}

// ---------------------------------------------------------------------------
// Pastas
// ---------------------------------------------------------------------------

export function usePlannerFolders(spaceId: string | null) {
  return useQuery({
    queryKey: plannerKeys.folders(spaceId ?? ''),
    queryFn: () =>
      requestJson<PlannerFolderItem[]>(
        withQuery(routes.api.planner.folders, { spaceId: spaceId as string }),
        undefined,
        'Erro ao buscar as pastas',
      ),
    enabled: !!spaceId,
  })
}

export function useCreatePlannerFolder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: CreatePlannerFolderValues) =>
      requestJson<PlannerFolderItem>(routes.api.planner.folders, { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: folder => {
      queryClient.invalidateQueries({ queryKey: plannerKeys.folders(folder.spaceId) })
      toast.success('Pasta criada')
    },
    onError: handleMutationError,
  })
}

export function useUpdatePlannerFolder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdatePlannerFolderValues }) =>
      requestJson<PlannerFolderItem>(routes.api.planner.folderById(id), {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    onSuccess: folder => {
      // Visibilidade da pasta pode mudar a das notas e tarefas dentro dela.
      queryClient.invalidateQueries({ queryKey: plannerKeys.space(folder.spaceId) })
      toast.success('Pasta atualizada')
    },
    onError: handleMutationError,
  })
}

export function useDeletePlannerFolder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id }: { id: string; spaceId: string }) =>
      requestJson(routes.api.planner.folderById(id), { method: 'DELETE' }),
    onSuccess: (_result, { spaceId }) => {
      queryClient.invalidateQueries({ queryKey: plannerKeys.space(spaceId) })
      toast.success('Pasta excluída')
    },
    onError: handleMutationError,
  })
}

// ---------------------------------------------------------------------------
// Notas
// ---------------------------------------------------------------------------

export function usePlannerNotesByDate(spaceId: string | null, date: IsoDate) {
  return useQuery({
    queryKey: plannerKeys.notesByDate(spaceId ?? '', date),
    queryFn: () =>
      requestJson<PlannerNoteItem[]>(
        withQuery(routes.api.planner.notes, { spaceId: spaceId as string, date }),
        undefined,
        'Erro ao buscar as notas',
      ),
    enabled: !!spaceId,
  })
}

export function usePlannerNotesByFolder(spaceId: string | null, folderId: FolderFilter) {
  return useQuery({
    queryKey: plannerKeys.notesByFolder(spaceId ?? '', folderId),
    queryFn: () =>
      requestJson<PlannerNoteItem[]>(
        withQuery(routes.api.planner.notes, { spaceId: spaceId as string, folderId: folderParam(folderId) }),
        undefined,
        'Erro ao buscar as notas',
      ),
    enabled: !!spaceId,
  })
}

export function usePlannerNote(id: string) {
  return useQuery({
    queryKey: plannerKeys.note(id),
    queryFn: () => requestJson<PlannerNoteDetail>(routes.api.planner.noteById(id), undefined, 'Erro ao abrir a nota'),
    // Com a nota aberta, o editor é a fonte da verdade: voltar à aba não recarrega por cima do que se digita.
    refetchOnWindowFocus: false,
  })
}

export function useCreatePlannerNote() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: CreatePlannerNoteValues) =>
      requestJson<PlannerNoteDetail>(routes.api.planner.notes, { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: note => {
      queryClient.setQueryData(plannerKeys.note(note.id), note)
      invalidateNotes(queryClient, note.spaceId)
    },
    onError: handleMutationError,
  })
}

/** Salva campos da nota (o editor usa para o salvamento automático; não mostra toast de sucesso). */
export function useUpdatePlannerNote() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdatePlannerNoteValues }) =>
      requestJson<PlannerNoteDetail>(routes.api.planner.noteById(id), {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    onSuccess: note => {
      queryClient.setQueryData<PlannerNoteDetail>(plannerKeys.note(note.id), note)
      invalidateNotes(queryClient, note.spaceId)
    },
    onError: handleMutationError,
  })
}

export function useDeletePlannerNote() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id }: { id: string; spaceId: string }) =>
      requestJson(routes.api.planner.noteById(id), { method: 'DELETE' }),
    onSuccess: (_result, { id, spaceId }) => {
      queryClient.removeQueries({ queryKey: plannerKeys.note(id) })
      invalidateNotes(queryClient, spaceId)
      toast.success('Nota excluída')
    },
    onError: handleMutationError,
  })
}

// ---------------------------------------------------------------------------
// Tarefas
// ---------------------------------------------------------------------------

export function usePlannerTasksByDate(spaceId: string | null, date: IsoDate) {
  return useQuery({
    queryKey: plannerKeys.tasksByDate(spaceId ?? '', date),
    queryFn: () =>
      requestJson<PlannerTaskItem[]>(
        withQuery(routes.api.planner.tasks, { spaceId: spaceId as string, date }),
        undefined,
        'Erro ao buscar as tarefas',
      ),
    enabled: !!spaceId,
  })
}

export function usePlannerOpenTasks(spaceId: string | null) {
  return useQuery({
    queryKey: plannerKeys.tasksOpen(spaceId ?? ''),
    queryFn: () =>
      requestJson<PlannerTaskItem[]>(
        withQuery(routes.api.planner.tasks, { spaceId: spaceId as string, view: 'open' }),
        undefined,
        'Erro ao buscar as tarefas',
      ),
    enabled: !!spaceId,
  })
}

export function usePlannerTasksByFolder(spaceId: string | null, folderId: FolderFilter) {
  return useQuery({
    queryKey: plannerKeys.tasksByFolder(spaceId ?? '', folderId),
    queryFn: () =>
      requestJson<PlannerTaskItem[]>(
        withQuery(routes.api.planner.tasks, { spaceId: spaceId as string, folderId: folderParam(folderId) }),
        undefined,
        'Erro ao buscar as tarefas',
      ),
    enabled: !!spaceId,
  })
}

export function useCreatePlannerTask() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: CreatePlannerTaskValues) =>
      requestJson<PlannerTaskItem>(routes.api.planner.tasks, { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: task => invalidateTasks(queryClient, task.spaceId),
    onError: handleMutationError,
  })
}

export function useUpdatePlannerTask() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdatePlannerTaskValues }) =>
      requestJson<PlannerTaskItem>(routes.api.planner.taskById(id), {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    onSuccess: task => invalidateTasks(queryClient, task.spaceId),
    onError: handleMutationError,
  })
}

export function useDeletePlannerTask() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id }: { id: string; spaceId: string }) =>
      requestJson(routes.api.planner.taskById(id), { method: 'DELETE' }),
    onSuccess: (_result, { spaceId }) => {
      invalidateTasks(queryClient, spaceId)
      toast.success('Tarefa excluída')
    },
    onError: handleMutationError,
  })
}

/**
 * Marca ou desmarca a tarefa. A caixa muda na hora (otimista) em todas as listas do espaço;
 * se a API falhar, volta como estava.
 */
export function useTogglePlannerTask() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ task, completed }: { task: PlannerTaskItem; completed: boolean }) =>
      requestJson<{ task: PlannerTaskItem; next: PlannerTaskItem | null }>(
        routes.api.planner.completeTask(task.id),
        { method: completed ? 'POST' : 'DELETE' },
        completed ? 'Erro ao concluir a tarefa' : 'Erro ao reabrir a tarefa',
      ),
    onMutate: async ({ task, completed }) => {
      const key = plannerKeys.tasks(task.spaceId)
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueriesData<PlannerTaskItem[]>({ queryKey: key })
      const today = todayIso()
      queryClient.setQueriesData<PlannerTaskItem[]>({ queryKey: key }, list =>
        list?.map(item =>
          item.id === task.id
            ? {
                ...item,
                completedOn: completed ? today : null,
                completedAt: completed ? new Date().toISOString() : null,
              }
            : item,
        ),
      )
      return { previous }
    },
    onSuccess: ({ next }, { completed }) => {
      if (completed && next) toast.success('Concluída. A próxima já está na agenda.')
    },
    onError: (error: Error, _variables, context) => {
      for (const [key, data] of context?.previous ?? []) queryClient.setQueryData(key, data)
      toast.error(error.message)
    },
    onSettled: (_data, _error, { task }) => invalidateTasks(queryClient, task.spaceId),
  })
}

// ---------------------------------------------------------------------------
// Rotina
// ---------------------------------------------------------------------------

/** A própria rotina (`canEdit`) primeiro, se já existir, e as compartilhadas no espaço. */
export function usePlannerRoutines(spaceId: string | null) {
  return useQuery({
    queryKey: plannerKeys.routines(spaceId ?? ''),
    queryFn: () =>
      requestJson<PlannerRoutineView[]>(
        withQuery(routes.api.planner.routines, { spaceId: spaceId as string }),
        undefined,
        'Erro ao buscar a rotina',
      ),
    enabled: !!spaceId,
  })
}

/** Espera a lista recarregar: o formulário fecha já com a rotina nova na tela. */
function refreshRoutines(queryClient: QueryClient, spaceId: string) {
  return queryClient.invalidateQueries({ queryKey: plannerKeys.routines(spaceId) })
}

export function useUpdatePlannerRoutine() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: UpdatePlannerRoutineValues) =>
      requestJson(routes.api.planner.routines, { method: 'PATCH', body: JSON.stringify(data) }),
    onSuccess: (_result, { spaceId, visibility }) => {
      toast.success(visibility === 'shared' ? 'Rotina compartilhada com o espaço' : 'Só você vê a sua rotina')
      return refreshRoutines(queryClient, spaceId)
    },
    onError: handleMutationError,
  })
}

export function useCreatePlannerRoutineItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: CreatePlannerRoutineItemValues) =>
      requestJson<PlannerRoutineEntry>(routes.api.planner.routineItems, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    onSuccess: (_item, { spaceId }) => refreshRoutines(queryClient, spaceId),
    onError: handleMutationError,
  })
}

export function useUpdatePlannerRoutineItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; spaceId: string; data: UpdatePlannerRoutineItemValues }) =>
      requestJson<PlannerRoutineEntry>(routes.api.planner.routineItemById(id), {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    onSuccess: (_item, { spaceId }) => refreshRoutines(queryClient, spaceId),
    onError: handleMutationError,
  })
}

/** Com `onlyWeekday`, tira o item só desse dia. */
export function useDeletePlannerRoutineItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, onlyWeekday }: { id: string; spaceId: string; onlyWeekday?: number }) => {
      const url = routes.api.planner.routineItemById(id)
      return requestJson(onlyWeekday === undefined ? url : withQuery(url, { onlyWeekday: String(onlyWeekday) }), {
        method: 'DELETE',
      })
    },
    onSuccess: (_result, { spaceId }) => {
      toast.success('Item excluído da rotina')
      return refreshRoutines(queryClient, spaceId)
    },
    onError: handleMutationError,
  })
}

export function useCopyPlannerRoutineDay() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: CopyPlannerRoutineDayValues) =>
      requestJson(routes.api.planner.copyRoutineDay, { method: 'POST', body: JSON.stringify(data) }),
    onSuccess: (_result, { spaceId }) => {
      toast.success('Dia copiado')
      return refreshRoutines(queryClient, spaceId)
    },
    onError: handleMutationError,
  })
}

// ---------------------------------------------------------------------------
// Busca
// ---------------------------------------------------------------------------

export function usePlannerSearch(spaceId: string | null, query: string) {
  const trimmed = query.trim()
  return useQuery({
    queryKey: plannerKeys.search(spaceId ?? '', trimmed),
    queryFn: () =>
      requestJson<{ notes: PlannerNoteItem[]; tasks: PlannerTaskItem[] }>(
        withQuery(routes.api.planner.search, { spaceId: spaceId as string, q: trimmed }),
        undefined,
        'Erro ao buscar',
      ),
    enabled: !!spaceId && trimmed.length >= 2,
    placeholderData: previous => previous,
  })
}
