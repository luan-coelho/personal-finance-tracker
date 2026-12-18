'use client'

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

import type { PlannerFolderItem } from '@/hooks/use-planner'

import { flattenFolders } from '@/lib/planner/folder-tree'

const NONE = 'none'

interface FolderSelectProps {
  folders: PlannerFolderItem[]
  value: string | null
  onChange: (folderId: string | null) => void
  /** Rótulo da opção sem pasta ("Sem pasta" ou "Nenhuma (raiz)"). */
  noneLabel?: string
  /** Tira esta pasta e as de dentro (para mover uma pasta). */
  excludeId?: string
  disabled?: boolean
  id?: string
}

/** Escolha de pasta com a hierarquia indentada. Pastas que a pessoa não pode alterar ficam de fora. */
export function FolderSelect({
  folders,
  value,
  onChange,
  noneLabel = 'Sem pasta',
  excludeId,
  disabled,
  id,
}: FolderSelectProps) {
  const options = flattenFolders(folders, excludeId).filter(
    option => option.folder.canEdit || option.folder.id === value,
  )

  return (
    <Select value={value ?? NONE} onValueChange={next => onChange(next === NONE ? null : next)} disabled={disabled}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NONE}>{noneLabel}</SelectItem>
        {options.map(({ folder, depth }) => (
          <SelectItem key={folder.id} value={folder.id}>
            <span style={{ paddingLeft: depth * 12 }}>{folder.name}</span>
            {folder.visibility === 'private' && <span className="text-muted-foreground"> · privada</span>}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
