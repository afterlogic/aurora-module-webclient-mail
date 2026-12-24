import type { QueryClient, QueryKey } from '@tanstack/vue-query'

import { FolderFilter } from '../config/folderTypes'
import {
  buildMailMessagesListQueryKey,
  type GetMailMessagesParams,
  type MailMessagesListQueryKey,
} from '../queries/getMessages.query'
import { patchFolderCountsDelta } from './folderCountsCache'
import type { MailMessage } from './mailMessage'
import { isUnifiedInboxFolder } from './unifiedMailboxLabels'
import { toShortMessageUid } from './mailApiUids'
import { buildMessageLongUid, parseMessageLongUid } from './mailMessageLinks'

export interface RawMessageListItem {
  '@Object'?: string
  Folder?: string
  Uid?: number | string
  UnifiedUid?: string
  IsSeen?: boolean
  IsFlagged?: boolean
  Threads?: Array<number | string>
  [key: string]: unknown
}

export interface RawMessageCollection {
  '@Collection'?: RawMessageListItem[]
  '@Count'?: number
  MessageResultCount?: number
  MessageCount?: number
  MessageUnseenCount?: number
  [key: string]: unknown
}

export type MailMessagesQueryKey = MailMessagesListQueryKey

export function getMailMessagesQueryKey(
  params: GetMailMessagesParams | null,
): MailMessagesQueryKey | null {
  return buildMailMessagesListQueryKey(params)
}

export function findMailMessagesQueryKeysForFolder(
  queryClient: QueryClient,
  accountId: number,
  folder: string,
): MailMessagesQueryKey[] {
  const keys: MailMessagesQueryKey[] = []
  const queries = [
    ...queryClient.getQueryCache().findAll({ queryKey: ['Mail', 'GetMessages'] }),
    ...queryClient.getQueryCache().findAll({ queryKey: ['Mail', 'GetUnifiedMailboxMessages'] }),
  ]

  for (const query of queries) {
    const params = query.queryKey[2] as GetMailMessagesParams | undefined

    if (!params) {
      continue
    }

    const matchesFolder =
      params.Folder === folder ||
      (isUnifiedInboxFolder(folder) && isUnifiedInboxFolder(params.Folder))

    if (params.AccountID === accountId && matchesFolder) {
      const key = getMailMessagesQueryKey(params)

      if (key) {
        keys.push(key)
      }
    }
  }

  return keys
}

export function getRawMessageLongUid(
  item: RawMessageListItem,
  defaultAccountId: number,
): string {
  if (item.UnifiedUid) {
    return String(item.UnifiedUid)
  }

  const folder = String(item.Folder ?? '')
  const uid = String(item.Uid ?? '')

  return buildMessageLongUid(defaultAccountId, folder, uid)
}

function cloneCollection(data: RawMessageCollection): RawMessageCollection {
  const collection = Array.isArray(data['@Collection']) ? [...data['@Collection']] : []

  return {
    ...data,
    '@Collection': collection,
  }
}

export function patchMailMessagesCache(
  queryClient: QueryClient,
  queryKey: MailMessagesQueryKey,
  patch: (data: RawMessageCollection) => RawMessageCollection,
): void {
  queryClient.setQueryData(queryKey, (current) => {
    if (!current || typeof current !== 'object') {
      return current
    }

    return patch(cloneCollection(current as RawMessageCollection))
  })
}

export function snapshotMailMessagesCache(
  queryClient: QueryClient,
  queryKey: MailMessagesQueryKey,
): RawMessageCollection | undefined {
  const current = queryClient.getQueryData(queryKey)

  if (!current || typeof current !== 'object') {
    return undefined
  }

  return cloneCollection(current as RawMessageCollection)
}

export function restoreMailMessagesCache(
  queryClient: QueryClient,
  queryKey: MailMessagesQueryKey,
  snapshot: RawMessageCollection | undefined,
): void {
  if (snapshot) {
    queryClient.setQueryData(queryKey, snapshot)
  }
}

function mailMessageToRawListItem(message: MailMessage): RawMessageListItem {
  return {
    '@Object': 'Object/Message',
    Folder: message.folder,
    Uid: message.uid,
    ...(message.unifiedUid ? { UnifiedUid: message.unifiedUid } : {}),
    Subject: message.subject,
    IsSeen: message.seen,
    IsFlagged: message.flagged,
    IsAnswered: message.answered,
    IsForwarded: message.forwarded,
    HasAttachments: message.hasAttachments,
    HasIcalAttachment: message.hasIcalAttachment,
    HasVcardAttachment: message.hasVcardAttachment,
    Importance: message.importance,
    Threads: message.threadUids,
    TimeStampInUTC: message.timeStampInUtc,
  }
}

export function collectRawMessagesForTransfer(
  queryClient: QueryClient,
  accountId: number,
  longUids: string[],
  fromFolders: string[],
  fallbackMessages: MailMessage[] = [],
): RawMessageListItem[] {
  const longUidSet = new Set(longUids)
  const byLongUid = new Map<string, RawMessageListItem>()

  for (const folder of fromFolders) {
    for (const key of findMailMessagesQueryKeysForFolder(queryClient, accountId, folder)) {
      const data = queryClient.getQueryData(key) as RawMessageCollection | undefined
      const collection = Array.isArray(data?.['@Collection']) ? data['@Collection'] : []

      for (const item of collection) {
        const longUid = getRawMessageLongUid(item, accountId)

        if (longUidSet.has(longUid) && !byLongUid.has(longUid)) {
          byLongUid.set(longUid, item)
        }
      }
    }
  }

  for (const longUid of longUids) {
    if (byLongUid.has(longUid)) {
      continue
    }

    const message = fallbackMessages.find((entry) => entry.longUid === longUid)

    if (message) {
      byLongUid.set(longUid, mailMessageToRawListItem(message))
    }
  }

  return longUids
    .map((longUid) => byLongUid.get(longUid))
    .filter((item): item is RawMessageListItem => item != null)
}

function shouldPatchDestinationFolderQuery(
  params: GetMailMessagesParams,
  items: RawMessageListItem[],
): boolean {
  if (params.Offset !== 0 || params.Search !== '') {
    return false
  }

  if (params.Filters === '') {
    return true
  }

  if (params.Filters === FolderFilter.Unseen) {
    return items.some((item) => item.IsSeen !== true)
  }

  if (params.Filters === FolderFilter.Flagged) {
    return items.some((item) => item.IsFlagged === true)
  }

  return false
}

export function optimisticallyAddMessagesToDestinationFolderCache(
  queryClient: QueryClient,
  accountId: number,
  toFolder: string,
  rawMessages: RawMessageListItem[],
): Map<MailMessagesQueryKey, RawMessageCollection> {
  const snapshots = new Map<MailMessagesQueryKey, RawMessageCollection>()

  if (rawMessages.length === 0) {
    return snapshots
  }

  const movedItems = rawMessages.map((item) => ({
    ...item,
    Folder: toFolder,
  }))
  const movedLongUids = new Set(
    movedItems.map((item) => getRawMessageLongUid(item, accountId)),
  )

  for (const key of findMailMessagesQueryKeysForFolder(queryClient, accountId, toFolder)) {
    const params = key[2]

    if (!shouldPatchDestinationFolderQuery(params, movedItems)) {
      continue
    }

    const current = queryClient.getQueryData(key)

    if (current == null || typeof current !== 'object') {
      continue
    }

    const snapshot = snapshotMailMessagesCache(queryClient, key)

    if (!snapshot) {
      continue
    }

    snapshots.set(key, snapshot)

    patchMailMessagesCache(queryClient, key, (data) => {
      const collection = Array.isArray(data['@Collection']) ? data['@Collection'] : []
      const withoutDuplicates = collection.filter(
        (item) => !movedLongUids.has(getRawMessageLongUid(item, accountId)),
      )
      const nextCollection = [...movedItems, ...withoutDuplicates].slice(0, params.Limit)
      const addedCount = movedItems.length
      const unseenAdded = movedItems.filter((item) => item.IsSeen !== true).length

      return {
        ...data,
        '@Collection': nextCollection,
        '@Count': Math.max(0, Number(data['@Count'] ?? collection.length) + addedCount),
        MessageResultCount: Math.max(
          0,
          Number(data.MessageResultCount ?? collection.length) + addedCount,
        ),
        MessageCount: Math.max(0, Number(data.MessageCount ?? collection.length) + addedCount),
        MessageUnseenCount: Math.max(
          0,
          Number(data.MessageUnseenCount ?? 0) + unseenAdded,
        ),
      }
    })
  }

  return snapshots
}

export function restoreOptimisticMoveDestinationCache(
  queryClient: QueryClient,
  snapshots: Map<MailMessagesQueryKey, RawMessageCollection>,
): void {
  for (const [key, snapshot] of snapshots) {
    restoreMailMessagesCache(queryClient, key, snapshot)
  }
}

export function removeMessagesFromMailMessagesCache(
  queryClient: QueryClient,
  queryKey: MailMessagesQueryKey,
  longUids: Set<string>,
  accountId: number,
): void {
  patchMailMessagesCache(queryClient, queryKey, (data) => {
    const collection = Array.isArray(data['@Collection']) ? data['@Collection'] : []
    const nextCollection = collection.filter((item) => {
      const longUid = getRawMessageLongUid(item, accountId)

      return !longUids.has(longUid)
    })
    const removedCount = collection.length - nextCollection.length

    return {
      ...data,
      '@Collection': nextCollection,
      '@Count': Math.max(0, Number(data['@Count'] ?? collection.length) - removedCount),
      MessageResultCount: Math.max(
        0,
        Number(data.MessageResultCount ?? collection.length) - removedCount,
      ),
      MessageCount: Math.max(0, Number(data.MessageCount ?? collection.length) - removedCount),
    }
  })
}

export function setMessagesRepliedInMailMessagesCache(
  queryClient: QueryClient,
  accountId: number,
  folder: string,
  uid: string,
  options: { isReply?: boolean; isForward?: boolean },
): void {
  const longUid = buildMessageLongUid(accountId, folder, uid)
  const keys = findMailMessagesQueryKeysForFolder(queryClient, accountId, folder)

  for (const key of keys) {
    patchMailMessagesCache(queryClient, key, (data) => {
      const collection = Array.isArray(data['@Collection']) ? data['@Collection'] : []

      const nextCollection = collection.map((item) => {
        const itemLongUid = getRawMessageLongUid(item, accountId)

        if (itemLongUid !== longUid) {
          return item
        }

        return {
          ...item,
          ...(options.isReply ? { IsAnswered: true } : {}),
          ...(options.isForward ? { IsForwarded: true } : {}),
        }
      })

      return {
        ...data,
        '@Collection': nextCollection,
      }
    })
  }
}

export function removeMessageFromMailMessagesCacheForFolder(
  queryClient: QueryClient,
  accountId: number,
  folder: string,
  uid: string,
): void {
  const longUid = buildMessageLongUid(accountId, folder, uid)
  const keys = findMailMessagesQueryKeysForFolder(queryClient, accountId, folder)

  for (const key of keys) {
    removeMessagesFromMailMessagesCache(queryClient, key, new Set([longUid]), accountId)
  }
}

export function setMessagesFlaggedInMailMessagesCache(
  queryClient: QueryClient,
  queryKey: MailMessagesQueryKey,
  longUids: Set<string>,
  flagged: boolean,
  accountId: number,
  options: { removeWhenUnflagged?: boolean } = {},
): void {
  if (!flagged && options.removeWhenUnflagged) {
    removeMessagesFromMailMessagesCache(queryClient, queryKey, longUids, accountId)
    return
  }

  patchMailMessagesCache(queryClient, queryKey, (data) => {
    const collection = Array.isArray(data['@Collection']) ? data['@Collection'] : []

    const nextCollection = collection.map((item) => {
      const longUid = getRawMessageLongUid(item, accountId)

      if (!longUids.has(longUid)) {
        return item
      }

      return {
        ...item,
        IsFlagged: flagged,
      }
    })

    return {
      ...data,
      '@Collection': nextCollection,
    }
  })
}

export function setMessagesSeenInMailMessagesCache(
  queryClient: QueryClient,
  queryKey: MailMessagesQueryKey,
  longUids: Set<string>,
  seen: boolean,
  accountId: number,
  options: { removeWhenUnseenFilter?: boolean } = {},
): void {
  if (seen && options.removeWhenUnseenFilter) {
    removeMessagesFromMailMessagesCache(queryClient, queryKey, longUids, accountId)
    return
  }

  patchMailMessagesCache(queryClient, queryKey, (data) => {
    const collection = Array.isArray(data['@Collection']) ? data['@Collection'] : []
    let unseenDelta = 0

    const nextCollection = collection.map((item) => {
      const longUid = getRawMessageLongUid(item, accountId)

      if (!longUids.has(longUid)) {
        return item
      }

      const wasSeen = item.IsSeen === true

      if (wasSeen !== seen) {
        unseenDelta += seen ? -1 : 1
      }

      return {
        ...item,
        IsSeen: seen,
      }
    })

    return {
      ...data,
      '@Collection': nextCollection,
      MessageUnseenCount: Math.max(
        0,
        Number(data.MessageUnseenCount ?? 0) + unseenDelta,
      ),
    }
  })
}

export function setAllMessagesSeenInMailMessagesCache(
  queryClient: QueryClient,
  queryKey: MailMessagesQueryKey,
): void {
  patchMailMessagesCache(queryClient, queryKey, (data) => {
    const collection = Array.isArray(data['@Collection']) ? data['@Collection'] : []

    return {
      ...data,
      '@Collection': collection.map((item) => ({
        ...item,
        IsSeen: true,
      })),
      MessageUnseenCount: 0,
    }
  })
}

export function clearMailMessagesCache(
  queryClient: QueryClient,
  queryKey: MailMessagesQueryKey,
): void {
  patchMailMessagesCache(queryClient, queryKey, (data) => ({
    ...data,
    '@Collection': [],
    '@Count': 0,
    MessageResultCount: 0,
    MessageCount: 0,
    MessageUnseenCount: 0,
  }))
}

export function collectMailMessagesQueryKeys(
  queryClient: QueryClient,
  accountId: number,
  folders: string[],
  extraKey: MailMessagesQueryKey | null = null,
): MailMessagesQueryKey[] {
  const seen = new Set<string>()
  const keys: MailMessagesQueryKey[] = []

  const push = (key: MailMessagesQueryKey | null): void => {
    if (!key) {
      return
    }

    const id = JSON.stringify(key)

    if (seen.has(id)) {
      return
    }

    seen.add(id)
    keys.push(key)
  }

  push(extraKey)

  for (const folder of folders) {
    if (folder === '') {
      continue
    }

    for (const key of findMailMessagesQueryKeysForFolder(queryClient, accountId, folder)) {
      push(key)
    }
  }

  return keys
}

export function discardInactiveFlaggedMailMessageLists(
  queryClient: QueryClient,
  accountId: number,
  folder: string,
): void {
  const queries = [
    ...queryClient.getQueryCache().findAll({ queryKey: ['Mail', 'GetMessages'] }),
    ...queryClient.getQueryCache().findAll({ queryKey: ['Mail', 'GetUnifiedMailboxMessages'] }),
  ]

  for (const query of queries) {
    const key = toMailMessagesQueryKey(query.queryKey)

    if (!key || query.isActive()) {
      continue
    }

    const params = key[2]
    const matchesFolder =
      params.Folder === folder ||
      (isUnifiedInboxFolder(folder) && isUnifiedInboxFolder(params.Folder))

    if (
      params.AccountID !== accountId ||
      !matchesFolder ||
      params.Filters !== FolderFilter.Flagged
    ) {
      continue
    }

    void queryClient.removeQueries({ queryKey: query.queryKey, exact: true })
  }
}

export function whenMailMessageListFetchesSettle(
  queryClient: QueryClient,
  accountId: number,
  folders: string[],
): Promise<void> {
  const folderSet = new Set(folders.filter((folder) => folder !== ''))

  const predicate = (query: { queryKey: QueryKey }): boolean => {
    const key = toMailMessagesQueryKey(query.queryKey)

    if (!key || key[2].AccountID !== accountId) {
      return false
    }

    if (folderSet.has(key[2].Folder)) {
      return true
    }

    return [...folderSet].some(
      (folder) => isUnifiedInboxFolder(folder) && isUnifiedInboxFolder(key[2].Folder),
    )
  }

  if (queryClient.isFetching({ predicate }) === 0) {
    return Promise.resolve()
  }

  return new Promise((resolve) => {
    const unsubscribe = queryClient.getQueryCache().subscribe(() => {
      if (queryClient.isFetching({ predicate }) === 0) {
        unsubscribe()
        resolve()
      }
    })

    if (queryClient.isFetching({ predicate }) === 0) {
      unsubscribe()
      resolve()
    }
  })
}

export async function invalidateFolderQueries(queryClient: QueryClient): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['Mail', 'GetFolders'] }),
    queryClient.invalidateQueries({ queryKey: ['Mail', 'GetRelevantFoldersInformation'] }),
    queryClient.invalidateQueries({ queryKey: ['Mail', 'GetUnifiedRelevantFoldersInformation'] }),
  ])
}

export async function invalidateMailMessagesForFolder(
  queryClient: QueryClient,
  accountId: number,
  folder: string,
): Promise<void> {
  await queryClient.invalidateQueries({
    predicate: (query) => {
      const key = toMailMessagesQueryKey(query.queryKey)

      if (!key) {
        return false
      }

      const params = key[2]
      const matchesFolder =
        params.Folder === folder ||
        (isUnifiedInboxFolder(folder) && isUnifiedInboxFolder(params.Folder))

      return params.AccountID === accountId && matchesFolder
    },
    refetchType: 'all',
  })
}

export async function invalidateMailMessagesAfterFolderTransfer(
  queryClient: QueryClient,
  accountId: number,
  toFolder: string,
  fromFolders: string[] = [],
  refreshFolderCounts = true,
): Promise<void> {
  if (refreshFolderCounts) {
    await invalidateFolderQueries(queryClient)
  }

  const folders = new Set([toFolder, ...fromFolders].filter((folder) => folder !== ''))

  await Promise.all(
    [...folders].map((folder) => invalidateMailMessagesForFolder(queryClient, accountId, folder)),
  )
}

export function applyFolderTransferCountsDelta(
  longUids: string[],
  toFolder: string,
  messages: Array<{ longUid: string; seen: boolean }>,
): void {
  let totalUnseen = 0

  for (const longUid of longUids) {
    const { folder } = parseMessageLongUid(longUid)

    if (!folder) {
      continue
    }

    const message = messages.find((entry) => entry.longUid === longUid)
    const unseen = message && !message.seen ? 1 : 0
    totalUnseen += unseen

    patchFolderCountsDelta(folder, { message: -1, unseen: -unseen })
  }

  patchFolderCountsDelta(toFolder, {
    message: longUids.length,
    unseen: totalUnseen,
  })
}

export function groupShortUidsByFolder(longUids: string[]): Record<string, string[]> {
  const grouped: Record<string, string[]> = {}

  for (const longUid of longUids) {
    const { folder, uid } = parseMessageLongUid(longUid)

    if (!folder || !uid) {
      continue
    }

    grouped[folder] ??= []
    grouped[folder].push(toShortMessageUid(longUid))
  }

  return grouped
}

export function toMailMessagesQueryKey(queryKey: QueryKey): MailMessagesQueryKey | null {
  if (
    Array.isArray(queryKey) &&
    queryKey[0] === 'Mail' &&
    (queryKey[1] === 'GetMessages' || queryKey[1] === 'GetUnifiedMailboxMessages') &&
    queryKey[2] &&
    typeof queryKey[2] === 'object'
  ) {
    return queryKey as unknown as MailMessagesQueryKey
  }

  return null
}
