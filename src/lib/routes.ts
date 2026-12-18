// Tipos para melhor suporte TypeScript
export type RouteParams = Record<string, string | number>

/**
 * Rotas centralizadas da aplicação
 *
 * Este arquivo centraliza todas as rotas da aplicação (frontend e API) para facilitar
 * manutenção e refatoração. Sempre use estas rotas em vez de strings hardcoded.
 */

// Função utilitária para validar IDs
const validateId = (id: string): string => {
  if (!id || id.trim() === '') {
    throw new Error('ID é obrigatório')
  }
  return id.trim()
}

export const routes = {
  // Rotas do Frontend (páginas)
  frontend: {
    home: '/',
    admin: {
      /** Destino depois do login e de `/` e `/admin`. */
      index: '/admin/home',
      home: {
        index: '/admin/home',
      },
      users: {
        index: '/admin/users',
      },
      transactions: {
        index: '/admin/transactions',
      },
      categories: {
        index: '/admin/categories',
      },
      tags: {
        index: '/admin/tags',
      },
      spaces: {
        index: '/admin/spaces',
        create: '/admin/spaces/new',
        edit: (id: string) => `/admin/spaces/${validateId(id)}/edit`,
        members: (id: string) => `/admin/spaces/${validateId(id)}/members`,
      },
      reserves: {
        index: '/admin/reserves',
        bySpace: (spaceId: string) => `/admin/reserves?spaceId=${validateId(spaceId)}`,
        create: '/admin/reserves/new',
        edit: (id: string) => `/admin/reserves/${validateId(id)}/edit`,
        movements: (id: string) => `/admin/reserves/${validateId(id)}/movements`,
      },
      budgets: {
        index: '/admin/budgets',
        create: '/admin/budgets/new',
        bySpace: (spaceId: string) => `/admin/budgets?spaceId=${validateId(spaceId)}`,
      },
      cycle: {
        index: '/admin/cycle',
        chart: '/admin/cycle/chart',
        history: '/admin/cycle/history',
        settings: '/admin/cycle/settings',
        about: '/admin/cycle/about',
        print: (cycleId: string) => `/admin/cycle/${validateId(cycleId)}/print`,
      },
      planner: {
        index: '/admin/planner',
        day: (date: string) => `/admin/planner?date=${date}`,
        routine: '/admin/planner/routine',
        upcoming: '/admin/planner/upcoming',
        folders: '/admin/planner/folders',
        folder: (id: string) => `/admin/planner/folders/${validateId(id)}`,
        note: (id: string) => `/admin/planner/notes/${validateId(id)}`,
        search: '/admin/planner/search',
        settings: '/admin/planner/settings',
      },
    },

    // Autenticação
    auth: {
      signIn: '/auth/signin',
    },
  },

  // Rotas da API (backend)
  api: {
    pushSubscriptions: {
      base: '/api/push-subscriptions',
      test: '/api/push-subscriptions/test',
      preferences: '/api/push-subscriptions/preferences',
    },
    dashboard: '/api/dashboard',
    users: {
      base: '/api/users',
      byId: (id: string) => `/api/users/${validateId(id)}`,
    },
    spaces: {
      base: '/api/spaces',
      byId: (id: string) => `/api/spaces/${validateId(id)}`,
    },
    reserves: {
      base: '/api/reserves',
      byId: (id: string) => `/api/reserves/${validateId(id)}`,
      bySpace: (spaceId: string) => `/api/reserves?spaceId=${validateId(spaceId)}`,
      movements: (reserveId: string) => `/api/reserves/${validateId(reserveId)}/movements`,
    },
    budgets: {
      base: '/api/budgets',
      byId: (id: string) => `/api/budgets/${validateId(id)}`,
      withSpending: (spaceId: string, month: string) =>
        `/api/budgets/with-spending?spaceId=${validateId(spaceId)}&month=${month}`,
      summary: (spaceId: string, month: string) => `/api/budgets/summary?spaceId=${validateId(spaceId)}&month=${month}`,
      categories: (spaceId: string, month: string) =>
        `/api/budgets/categories?spaceId=${validateId(spaceId)}&month=${month}`,
    },
    cycle: {
      chart: '/api/cycle/chart',
      cycles: '/api/cycle/cycles',
      cycleById: (id: string) => `/api/cycle/cycles/${validateId(id)}`,
      observations: '/api/cycle/observations',
      observationByDate: (date: string) => `/api/cycle/observations/${validateId(date)}`,
    },
    planner: {
      folders: '/api/planner/folders',
      folderById: (id: string) => `/api/planner/folders/${validateId(id)}`,
      notes: '/api/planner/notes',
      noteById: (id: string) => `/api/planner/notes/${validateId(id)}`,
      tasks: '/api/planner/tasks',
      taskById: (id: string) => `/api/planner/tasks/${validateId(id)}`,
      completeTask: (id: string) => `/api/planner/tasks/${validateId(id)}/complete`,
      routines: '/api/planner/routines',
      routineItems: '/api/planner/routines/items',
      routineItemById: (id: string) => `/api/planner/routines/items/${validateId(id)}`,
      copyRoutineDay: '/api/planner/routines/copy-day',
      attachments: '/api/planner/attachments',
      search: '/api/planner/search',
    },
  },
}

export type FrontendRoutes = typeof routes.frontend
export type ApiRoutes = typeof routes.api
