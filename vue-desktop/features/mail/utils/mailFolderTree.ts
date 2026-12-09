import { FolderType, UNIFIED_INBOX_FULL_NAME, type FolderTypeValue } from '../config/folderTypes'
import type { MailFolder, MailFolderTree } from './mailFolder'
import { getFolderStorageKey } from './mailFolderDisplay'
import { flattenMailFolders } from './parseMailFolders'

const SYSTEM_FOLDER_TYPES_WITH_TOTAL_COUNT = new Set<FolderTypeValue>([
  FolderType.Drafts,
  FolderType.Sent,
  FolderType.Trash,
])

export function getFolderNamesToRefresh(
  tree: MailFolderTree,
  currentFolderFullName = '',
): string[] {
  const folders: string[] = []

  if (tree.inboxFolder) {
    folders.push(tree.inboxFolder.fullName)
  }

  for (const folder of flattenMailFolders(tree.collection)) {
    if (
      SYSTEM_FOLDER_TYPES_WITH_TOTAL_COUNT.has(folder.type) ||
      folder.alwaysRefresh ||
      folder.showTotalInsteadUnseenCount ||
      folder.isScheduledStorage ||
      folder.isNotesStorage
    ) {
      folders.push(folder.fullName)
    }
  }

  const spamFolder = flattenMailFolders(tree.collection).find(
    (folder) => folder.type === FolderType.Spam,
  )

  if (spamFolder) {
    folders.push(spamFolder.fullName)
  }

  if (currentFolderFullName) {
    folders.push(currentFolderFullName)
  }

  return [...new Set(folders)]
}

export function getUseListStatusIfPossible(
  tree: MailFolderTree,
  foldersToRequestCount: number,
): boolean {
  const foldersCount = flattenMailFolders(tree.collection).length

  return foldersCount < 100 || foldersToRequestCount > 50
}

export function rebuildNamedCollection(collection: MailFolder[]): Record<string, MailFolder> {
  const namedCollection: Record<string, MailFolder> = {}

  for (const folder of flattenMailFolders(collection)) {
    const storageKey = getFolderStorageKey(folder)
    namedCollection[storageKey] = folder

    if (folder.isVirtual && folder.type === FolderType.Starred) {
      namedCollection[`${folder.fullName}::starred`] = folder
    }
  }

  return namedCollection
}

export function findFolderByKey(
  tree: MailFolderTree | null,
  folderKey: string,
): MailFolder | null {
  if (!tree) {
    return null
  }

  if (folderKey === UNIFIED_INBOX_FULL_NAME) {
    return null
  }

  return tree.namedCollection[folderKey] ?? null
}

export function findFolderByType(
  tree: MailFolderTree | null,
  type: FolderTypeValue,
): MailFolder | null {
  if (!tree) {
    return null
  }

  return flattenMailFolders(tree.collection).find((folder) => folder.type === type) ?? null
}
