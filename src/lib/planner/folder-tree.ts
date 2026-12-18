/** Árvore de pastas montada a partir da lista plana da API (pasta sem pai visível vira raiz). */

interface TreeFolder {
  id: string
  parentId: string | null
  name: string
}

export interface FlatFolderOption<T extends TreeFolder> {
  folder: T
  depth: number
}

function sortByName<T extends TreeFolder>(folders: T[]) {
  return [...folders].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }))
}

export function childrenOf<T extends TreeFolder>(folders: T[], parentId: string | null): T[] {
  const ids = new Set(folders.map(folder => folder.id))
  return sortByName(
    folders.filter(folder =>
      parentId === null ? !folder.parentId || !ids.has(folder.parentId) : folder.parentId === parentId,
    ),
  )
}

/** Caminho da raiz até a pasta (inclusive). */
export function folderPath<T extends TreeFolder>(folders: T[], id: string): T[] {
  const byId = new Map(folders.map(folder => [folder.id, folder]))
  const path: T[] = []
  let current = byId.get(id)
  while (current && !path.includes(current)) {
    path.unshift(current)
    current = current.parentId ? byId.get(current.parentId) : undefined
  }
  return path
}

/** Lista em profundidade, com o nível de cada pasta, para seletores. `excludeId` tira uma subárvore. */
export function flattenFolders<T extends TreeFolder>(folders: T[], excludeId?: string): FlatFolderOption<T>[] {
  const result: FlatFolderOption<T>[] = []
  const visit = (parentId: string | null, depth: number) => {
    for (const folder of childrenOf(folders, parentId)) {
      if (folder.id === excludeId) continue
      result.push({ folder, depth })
      visit(folder.id, depth + 1)
    }
  }
  visit(null, 0)
  return result
}
