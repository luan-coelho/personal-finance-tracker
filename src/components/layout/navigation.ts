import type { IconName } from '@/components/ui/icon'

import { routes } from '@/lib/routes'

export interface NavItem {
  label: string
  href: string
  icon: IconName
  /** Ativo só na própria rota (a raiz de um módulo que tem subpáginas na navegação). */
  exact?: boolean
}

export interface NavGroup {
  title: string
  items: NavItem[]
}

/** Destinos do app, na ordem da AppSidebar. O primeiro grupo também alimenta a BottomNav. */
export const navGroups: NavGroup[] = [
  {
    title: 'Finanças',
    items: [
      { label: 'Início', href: routes.frontend.admin.home.index, icon: 'home' },
      { label: 'Transações', href: routes.frontend.admin.transactions.index, icon: 'credit-card' },
      { label: 'Orçamentos', href: routes.frontend.admin.budgets.index, icon: 'target' },
      { label: 'Reservas', href: routes.frontend.admin.reserves.index, icon: 'piggy-bank' },
    ],
  },
  {
    title: 'Ciclo',
    items: [
      { label: 'Hoje', href: routes.frontend.admin.cycle.index, icon: 'calendar-check', exact: true },
      { label: 'Gráfico', href: routes.frontend.admin.cycle.chart, icon: 'grid' },
      { label: 'Ciclos', href: routes.frontend.admin.cycle.history, icon: 'history' },
      { label: 'Ajustes', href: routes.frontend.admin.cycle.settings, icon: 'gear' },
    ],
  },
  {
    title: 'Planner',
    items: [
      { label: 'Hoje', href: routes.frontend.admin.planner.index, icon: 'sun', exact: true },
      { label: 'Rotina', href: routes.frontend.admin.planner.routine, icon: 'clock' },
      { label: 'Próximos', href: routes.frontend.admin.planner.upcoming, icon: 'calendar' },
      { label: 'Pastas', href: routes.frontend.admin.planner.folders, icon: 'folder' },
      { label: 'Busca', href: routes.frontend.admin.planner.search, icon: 'search' },
    ],
  },
  {
    title: 'Cadastros',
    items: [
      { label: 'Categorias', href: routes.frontend.admin.categories.index, icon: 'folder-tree' },
      { label: 'Tags', href: routes.frontend.admin.tags.index, icon: 'tag' },
    ],
  },
  {
    title: 'Administração',
    items: [
      { label: 'Espaços', href: routes.frontend.admin.spaces.index, icon: 'building-2' },
      { label: 'Usuários', href: routes.frontend.admin.users.index, icon: 'users' },
    ],
  },
]

/** Destinos da BottomNav nas telas de finanças (Radar: 3 a 5); o resto fica em "Mais", que abre o drawer. */
export const primaryNavItems: NavItem[] = navGroups[0].items

function groupItems(title: string) {
  return navGroups.find(group => group.title === title)?.items ?? []
}

/** Destinos da BottomNav dentro do módulo Ciclo. */
export const cycleNavItems: NavItem[] = groupItems('Ciclo')

/** Destinos da BottomNav dentro do módulo Planner. A Busca fica em "Mais" para a barra não passar de 5. */
export const plannerNavItems: NavItem[] = groupItems('Planner').filter(
  item => item.href !== routes.frontend.admin.planner.search,
)

const allNavItems = navGroups.flatMap(group => group.items)

/** A BottomNav acompanha o módulo: no Ciclo e no Planner mostra os destinos dele; no resto, os de finanças. */
export function getBottomNavItems(pathname: string) {
  if (isActivePath(pathname, routes.frontend.admin.cycle.index)) return cycleNavItems
  if (isActivePath(pathname, routes.frontend.admin.planner.index)) return plannerNavItems
  return primaryNavItems
}

export function isActivePath(pathname: string, href: string, exact = false) {
  return pathname === href || (!exact && pathname.startsWith(`${href}/`))
}

export function isActiveNavItem(pathname: string, item: NavItem) {
  return isActivePath(pathname, item.href, item.exact)
}

/** Raiz de um módulo (lista), onde a BottomNav aparece; telas internas usam só a AppBar com "voltar". */
export function isRootPath(pathname: string) {
  return allNavItems.some(item => item.href === pathname)
}

/** Telas-raiz de finanças, onde o FAB "Nova transação" aparece. */
export function isPrimaryRootPath(pathname: string) {
  return primaryNavItems.some(item => item.href === pathname)
}
