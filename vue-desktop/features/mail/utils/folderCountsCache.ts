import type { Ref } from 'vue'

import { queryClient } from '@/api-client'

import type { MailFolder } from './mailFolder'
import { flattenMailFolders } from './parseMailFolders'
import { beginFolderCountGeneration, finishFolderCountGeneration } from './folderCountsSync'

export type FolderCountTuple = [number, number, number | string, number | string]

export type FolderCountsMap = Record<string, FolderCountTuple>

let folderCountsRef: Ref<FolderCountsMap> | null = null

export function registerFolderCountsRef(ref: Ref<FolderCountsMap>): void {
  folderCountsRef = ref
}

export function isValidFolderCountEntry(entry: FolderCountTuple | number[] | undefined): boolean {
  return Array.isArray(entry) && entry.length > 3
}

export function resolveFolderCountEntry(
  counts: FolderCountsMap,
  folderFullName: string,
): FolderCountTuple | undefined {
  const direct = counts[folderFullName]

  if (isValidFolderCountEntry(direct)) {
    return direct
  }

  for (const [key, value] of Object.entries(counts)) {
    if (key.toLowerCase() === folderFullName.toLowerCase() && isValidFolderCountEntry(value)) {
      return value
    }
  }

  return undefined
}

export function mergeFolderCounts(
  current: FolderCountsMap,
  incoming: FolderCountsMap,
): FolderCountsMap {
  return {
    ...current,
    ...incoming,
  }
}

function adjustCountEntry(
  entry: unknown,
  delta: { message?: number; unseen?: number },
): unknown[] | null {
  if (!Array.isArray(entry) || entry.length < 2) {
    return null
  }

  const next = entry.slice()
  next[0] = Math.max(0, Number(next[0] ?? 0) + (delta.message ?? 0))
  next[1] = Math.max(0, Number(next[1] ?? 0) + (delta.unseen ?? 0))

  return next
}

function adjustCountsMap(
  counts: Record<string, unknown>,
  folderFullName: string,
  delta: { message?: number; unseen?: number },
): Record<string, unknown> | null {
  const key = Object.keys(counts).find(
    (name) => name.toLowerCase() === folderFullName.toLowerCase(),
  )

  if (!key) {
    return null
  }

  const nextEntry = adjustCountEntry(counts[key], delta)

  if (!nextEntry) {
    return null
  }

  return {
    ...counts,
    [key]: nextEntry,
  }
}

function adjustFolderCountsPayload(
  data: unknown,
  folderFullName: string,
  delta: { message?: number; unseen?: number },
): unknown {
  if (!data || typeof data !== 'object') {
    return data
  }

  const payload = data as Record<string, unknown>
  const next: Record<string, unknown> = { ...payload }
  let changed = false

  if (payload.Counts && typeof payload.Counts === 'object') {
    const adjusted = adjustCountsMap(
      payload.Counts as Record<string, unknown>,
      folderFullName,
      delta,
    )

    if (adjusted) {
      next.Counts = adjusted
      changed = true
    }
  }

  if (Array.isArray(payload.Accounts)) {
    let accountsChanged = false
    const accounts = payload.Accounts.map((account) => {
      if (!account || typeof account !== 'object') {
        return account
      }

      const record = account as Record<string, unknown>

      if (!record.Counts || typeof record.Counts !== 'object') {
        return account
      }

      const adjusted = adjustCountsMap(
        record.Counts as Record<string, unknown>,
        folderFullName,
        delta,
      )

      if (!adjusted) {
        return account
      }

      accountsChanged = true

      return {
        ...record,
        Counts: adjusted,
      }
    })

    if (accountsChanged) {
      next.Accounts = accounts
      changed = true
    }
  }

  if (folderFullName.toUpperCase() === 'INBOX' && Array.isArray(payload.Unified)) {
    const unified = adjustCountEntry(payload.Unified, delta)

    if (unified) {
      next.Unified = unified
      changed = true
    }
  }

  return changed ? next : data
}

function patchFolderCountQueries(
  folderFullName: string,
  delta: { message?: number; unseen?: number },
): void {
  const patch = (data: unknown) => adjustFolderCountsPayload(data, folderFullName, delta)

  queryClient.setQueriesData(
    { queryKey: ['Mail', 'GetRelevantFoldersInformation'] },
    patch,
  )
  queryClient.setQueriesData(
    { queryKey: ['Mail', 'GetUnifiedRelevantFoldersInformation'] },
    patch,
  )
}

export function beginOptimisticFolderCountChange(): void {
  beginFolderCountGeneration()
  // Drop in-flight auto-refresh responses. They were fetched before this edit
  // and would put the previous unseen total back on screen.
  void queryClient.cancelQueries({ queryKey: ['Mail', 'GetRelevantFoldersInformation'] })
  void queryClient.cancelQueries({
    queryKey: ['Mail', 'GetUnifiedRelevantFoldersInformation'],
  })
}

export function finishOptimisticFolderCountChange(): boolean {
  return finishFolderCountGeneration()
}

export function patchFolderCountsDelta(
  folderFullName: string,
  delta: { message?: number; unseen?: number },
): void {

  if (folderCountsRef) {
    const current = folderCountsRef.value
    const existing = resolveFolderCountEntry(current, folderFullName) ?? [0, 0, '', '']

    folderCountsRef.value = {
      ...current,
      [folderFullName]: [
        Math.max(0, Number(existing[0] ?? 0) + (delta.message ?? 0)),
        Math.max(0, Number(existing[1] ?? 0) + (delta.unseen ?? 0)),
        String(existing[2] ?? ''),
        String(existing[3] ?? ''),
      ],
    }
  }

  patchFolderCountQueries(folderFullName, delta)
}

export function getFoldersMissingCachedCounts(
  folders: MailFolder[],
  folderCounts: FolderCountsMap,
): string[] {
  return flattenMailFolders(folders)
    .filter(
      (folder) =>
        !folder.isVirtual &&
        folder.selectable &&
        folder.subscribed &&
        !isValidFolderCountEntry(resolveFolderCountEntry(folderCounts, folder.fullName)),
    )
    .map((folder) => folder.fullName)
}
