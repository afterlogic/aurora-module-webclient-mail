import { localStorage } from '@/commons/utils/storages'

import type { MailFolder } from './mailFolder'
import { flattenMailFolders } from './parseMailFolders'

const STORAGE_PREFIX = 'aurora_mail_account_'

export function getExpandedFoldersStorageKey(accountId: number): string {
  return `${STORAGE_PREFIX}${accountId}_expanded-folders`
}

export function readExpandedFolderNames(accountId: number): string[] {
  const raw = localStorage.getItem(getExpandedFoldersStorageKey(accountId))

  if (!raw) {
    return []
  }

  try {
    const parsed = JSON.parse(raw)

    return Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === 'string')
      : []
  } catch {
    return []
  }
}

export function writeExpandedFolderNames(accountId: number, folderNames: string[]): void {
  localStorage.setItem(getExpandedFoldersStorageKey(accountId), JSON.stringify(folderNames))
}

export function hasExpandedFoldersStorage(accountId: number): boolean {
  return localStorage.getItem(getExpandedFoldersStorageKey(accountId)) != null
}

export function getInitialExpandedFolderNames(
  accountId: number,
  folders: MailFolder[],
  foldersExpandedByDefault: boolean,
): string[] {
  if (foldersExpandedByDefault && !hasExpandedFoldersStorage(accountId)) {
    return flattenMailFolders(folders)
      .filter((folder) => folder.children.length > 0)
      .map((folder) => folder.fullName)
  }

  const storedNames = readExpandedFolderNames(accountId)
  const flatFolders = flattenMailFolders(folders)
  const byFullName = new Map(flatFolders.map((folder) => [folder.fullName, folder]))
  const byName = new Map(flatFolders.map((folder) => [folder.name, folder]))

  return storedNames
    .map((storedName) => byFullName.get(storedName)?.fullName ?? byName.get(storedName)?.fullName)
    .filter((value): value is string => typeof value === 'string')
}

export function toggleExpandedFolderName(
  accountId: number,
  folderFullName: string,
  folderName: string,
  expanded: boolean,
): string[] {
  const storedNames = readExpandedFolderNames(accountId)
  const nextNames = expanded
    ? [...storedNames, folderFullName]
    : storedNames.filter((name) => name !== folderName && name !== folderFullName)

  writeExpandedFolderNames(accountId, nextNames)

  return nextNames
}
