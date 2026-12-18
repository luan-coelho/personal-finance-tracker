'use client'

import { PlannerDigestCard } from '@/components/planner/planner-digest-card'
import { PageHeader } from '@/components/ui/page-header'

import { routes } from '@/lib/routes'

export default function PlannerSettingsPage() {
  return (
    <>
      <PageHeader
        variant="route"
        breadcrumb={[{ label: 'Planner', href: routes.frontend.admin.planner.index }]}
        title="Ajustes do Planner"
      />
      <div className="flex max-w-2xl flex-col gap-6">
        <PlannerDigestCard />
      </div>
    </>
  )
}
