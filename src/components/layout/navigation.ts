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

/** Destinos da BottomNav dentro do módulo Ciclo. */
export const cycleNavItems: NavItem[] = navGroups[1].items

const allNavItems = navGroups.flatMap(group => group.items)

/** A BottomNav acompanha o módulo: no Ciclo mostra os destinos do Ciclo; no resto, os de finanças. */
export function getBottomNavItems(pathname: string) {
  return isActivePath(pathname, routes.frontend.admin.cycle.index) ? cycleNavItems : primaryNavItems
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
