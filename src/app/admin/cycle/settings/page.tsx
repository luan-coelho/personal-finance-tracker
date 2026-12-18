'use client'

import { BipSettingsCard } from '@/components/cycle/bip-settings-card'
import { CycleReminderCard } from '@/components/cycle/cycle-reminder-card'
import { CycleSetup } from '@/components/cycle/cycle-setup'
import { CycleSkeleton } from '@/components/cycle/cycle-skeleton'
import { PartnerSettingsCard } from '@/components/cycle/partner-settings-card'
import { QueryErrorCard } from '@/components/query-error-card'
import { Card, CardContent } from '@/components/ui/card'
import { Icon } from '@/components/ui/icon'
import { List, ListItem } from '@/components/ui/list-item'
import { PageHeader } from '@/components/ui/page-header'

import { findCycleForDate, useCycleData } from '@/hooks/use-cycle'

import { todayIso } from '@/lib/cycle/cycle-format'
import { routes } from '@/lib/routes'

const PAGE_TITLE = 'Ajustes do ciclo'
const PAGE_DESCRIPTION = 'PBI, quem acompanha e lembrete'

export default function CycleSettingsPage() {
  const { chart, cycles, isLoading, isError, refetch } = useCycleData()

  if (isLoading) {
    return (
      <>
        <PageHeader title={PAGE_TITLE} description={PAGE_DESCRIPTION} />
        <CycleSkeleton />
      </>
    )
  }

  if (isError) {
    return (
      <>
        <PageHeader title={PAGE_TITLE} description={PAGE_DESCRIPTION} />
        <QueryErrorCard message="Não foi possível carregar os ajustes." onRetry={refetch} />
      </>
    )
  }

  if (!chart) {
    return (
      <>
        <PageHeader title={PAGE_TITLE} description={PAGE_DESCRIPTION} />
        <CycleSetup />
      </>
    )
  }

  return (
    <>
      <PageHeader title={PAGE_TITLE} description={PAGE_DESCRIPTION} />
      <BipSettingsCard chart={chart} currentCycle={findCycleForDate(cycles, todayIso())} />
      <PartnerSettingsCard chart={chart} />
      <CycleReminderCard />
      <Card>
        <CardContent>
          <List className="-mx-2">
            <ListItem
              icon="church"
              title="Sobre o método"
              meta="Por que o app não prevê nada, as regras e o ensinamento da Igreja"
              href={routes.frontend.admin.cycle.about}
              right={<Icon name="chevron-right" size={16} className="text-muted-foreground" />}
            />
          </List>
        </CardContent>
      </Card>
    </>
  )
}
