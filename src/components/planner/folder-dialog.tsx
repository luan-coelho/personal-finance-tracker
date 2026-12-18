'use client'

import { type FormEvent, useId, useState } from 'react'

import { FolderSelect } from '@/components/planner/folder-select'
import { VisibilityField } from '@/components/planner/visibility-field'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

import {
  type PlannerFolderItem,
  useCreatePlannerFolder,
  usePlannerFolders,
  useUpdatePlannerFolder,
} from '@/hooks/use-planner'

import { useSession } from '@/lib/auth-client'
import type { PlannerVisibility } from '@/lib/planner/planner-meta'

interface FolderDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  spaceId: string
  /** Pasta a editar; sem ela, cria uma nova dentro de `parentId`. */
  folder?: PlannerFolderItem | null
  parentId?: string | null
  onSaved?: (folder: PlannerFolderItem) => void
}

/** Criar pasta, ou renomear, mover e mudar quem vê. */
export function FolderDialog({ open, onOpenChange, ...props }: FolderDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {open && <FolderForm key={props.folder?.id ?? 'new'} {...props} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function FolderForm({
  spaceId,
  folder,
  parentId: initialParentId = null,
  onSaved,
  onDone,
}: Omit<FolderDialogProps, 'open' | 'onOpenChange'> & { onDone: () => void }) {
  const ids = useId()
  const { data: session } = useSession()
  const { data: folders = [] } = usePlannerFolders(spaceId)
  const createFolder = useCreatePlannerFolder()
  const updateFolder = useUpdatePlannerFolder()

  const [name, setName] = useState(folder?.name ?? '')
  const [parentId, setParentId] = useState<string | null>(folder ? folder.parentId : initialParentId)
  const parent = folders.find(item => item.id === parentId) ?? null
  const [visibilityChoice, setVisibility] = useState<PlannerVisibility>(
    folder?.visibility ?? parent?.visibility ?? 'private',
  )

  const inPrivateParent = parent?.visibility === 'private'
  const visibility: PlannerVisibility = inPrivateParent ? 'private' : visibilityChoice
  const isCreator = !folder || folder.createdBy === session?.user.id
  const isSaving = createFolder.isPending || updateFolder.isPending

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return
    const values = { name: name.trim(), parentId, ...(isCreator ? { visibility } : {}) }
    const options = {
      onSuccess: (saved: PlannerFolderItem) => {
        onSaved?.(saved)
        onDone()
      },
    }
    if (folder) updateFolder.mutate({ id: folder.id, data: values }, options)
    else createFolder.mutate({ spaceId, ...values }, options)
  }

  return (
    <form onSubmit={handleSubmit}>
      <DialogHeader>
        <DialogTitle>{folder ? 'Editar pasta' : 'Nova pasta'}</DialogTitle>
        <DialogDescription>Pastas guardam notas e tarefas; podem ter subpastas.</DialogDescription>
      </DialogHeader>
      <DialogBody>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor={`${ids}-name`}>Nome</FieldLabel>
            <Input
              id={`${ids}-name`}
              value={name}
              onChange={event => setName(event.target.value)}
              placeholder="Ex.: Trabalho, Projeto X, Reuniões"
              maxLength={80}
              autoComplete="off"
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${ids}-parent`}>Dentro de</FieldLabel>
            <FolderSelect
              id={`${ids}-parent`}
              folders={folders}
              value={parentId}
              onChange={setParentId}
              noneLabel="Nenhuma (fica em Pastas)"
              excludeId={folder?.id}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${ids}-visibility`}>Quem pode ver</FieldLabel>
            <VisibilityField
              id={`${ids}-visibility`}
              value={visibility}
              onChange={setVisibility}
              disabled={inPrivateParent || !isCreator}
              hint={
                inPrivateParent
                  ? 'Dentro de pasta privada tudo é privado.'
                  : !isCreator
                    ? 'Só quem criou a pasta muda quem pode ver.'
                    : visibility === 'private'
                      ? 'Só você vê a pasta e tudo o que estiver nela.'
                      : 'Membros do espaço veem a pasta; cada item ainda pode ser privado.'
              }
            />
          </Field>
        </FieldGroup>
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" variant="primary" loading={isSaving} disabled={!name.trim()}>
          {isSaving ? 'Salvando' : folder ? 'Salvar' : 'Criar pasta'}
        </Button>
      </DialogFooter>
    </form>
  )
}
