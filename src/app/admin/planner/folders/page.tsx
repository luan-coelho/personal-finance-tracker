'use client'

import { useState } from 'react'

import { FolderDialog } from '@/components/planner/folder-dialog'
import { PlannerSection } from '@/components/planner/planner-section'
import { PlannerListSkeleton, PlannerNoSpace } from '@/components/planner/planner-states'
import { SharedMark } from '@/components/planner/visibility-field'
import { QueryErrorCard } from '@/components/query-error-card'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { ListItem } from '@/components/ui/list-item'
import { PageActions } from '@/components/ui/page-actions'
import { PageHeader } from '@/components/ui/page-header'

import { usePlannerFolders, usePlannerSpaceId } from '@/hooks/use-planner'

import { childrenOf } from '@/lib/planner/folder-tree'
import { routes } from '@/lib/routes'

const PAGE_TITLE = 'Pastas'
const PAGE_DESCRIPTION = 'Organize notas e tarefas por assunto, projeto ou cliente'

export default function PlannerFoldersPage() {
  const { spaceId, isLoading: isSpaceLoading } = usePlannerSpaceId()
  const foldersQuery = usePlannerFolders(spaceId)
  const [isCreating, setIsCreating] = useState(false)

  const header = <PageHeader title={PAGE_TITLE} description={PAGE_DESCRIPTION} />

  if (!spaceId) {
    return (
      <>
        {header}
        {isSpaceLoading ? <PlannerListSkeleton /> : <PlannerNoSpace />}
      </>
    )
  }

  const folders = foldersQuery.data ?? []
  const roots = childrenOf(folders, null)

  return (
    <>
      {header}

      <PageActions
        actions={
          <Button variant="primary" icon="plus" onClick={() => setIsCreating(true)}>
            Nova pasta
          </Button>
        }
      />

      {foldersQuery.isError && (
        <QueryErrorCard message="Não foi possível carregar as pastas." onRetry={() => foldersQuery.refetch()} />
      )}

      {foldersQuery.isLoading ? (
        <PlannerListSkeleton />
      ) : (
        <PlannerSection title="Pastas" count={roots.length}>
          {roots.map(folder => {
            const subfolders = childrenOf(folders, folder.id).length
            return (
              <ListItem
                key={folder.id}
                href={routes.frontend.admin.planner.folder(folder.id)}
                icon="folder"
                tone={folder.visibility === 'shared' ? 'info' : 'muted'}
                title={folder.name}
                meta={[
                  folder.visibility === 'shared' ? 'Compartilhada' : 'Privada',
                  subfolders > 0 ? `${subfolders} ${subfolders === 1 ? 'subpasta' : 'subpastas'}` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                right={
                  <span className="flex items-center gap-2">
                    <SharedMark visibility={folder.visibility} />
                    <Icon name="chevron-right" size={16} className="text-muted-foreground" />
                  </span>
                }
              />
            )
          })}
          <ListItem
            href={routes.frontend.admin.planner.folder('none')}
            icon="inbox"
            title="Sem pasta"
            meta="Notas e tarefas que não estão em nenhuma pasta"
            right={<Icon name="chevron-right" size={16} className="text-muted-foreground" />}
          />
        </PlannerSection>
      )}

      <FolderDialog open={isCreating} onOpenChange={setIsCreating} spaceId={spaceId} />
    </>
  )
}
