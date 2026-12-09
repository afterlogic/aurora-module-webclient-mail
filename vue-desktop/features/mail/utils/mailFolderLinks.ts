import type { MailModuleSettings } from '@/commons/store'

import { FolderFilter, FolderType, UNIFIED_INBOX_FULL_NAME } from '../config/folderTypes'
import { getMailHash } from '../config/hashModuleNames'
import type { SortOrderValue } from '../config/messageTypes'
import { StarredMessagesSource } from '../config/starredMessagesSource'
import type { MailFolder } from './mailFolder'

export interface MailRouteState {
  accountHash: string
  folderFullName: string
  filters: string
  sortBy: string
  sortOrder: SortOrderValue
  page: number
  uid: string
  search: string
  customAction: string
}

function isPageParam(segment: string): boolean {
  return /^p[1-9]\d*$/.test(segment)
}

function isMessageParam(segment: string): boolean {
  return segment.startsWith('msg') && segment.length > 3
}

import { parseMessageRouteUid } from './mailMessageLinks'

function isSortByParam(segment: string): boolean {
  return segment.startsWith('sortby:')
}

function isSortOrderParam(segment: string): boolean {
  return segment.startsWith('sortorder:')
}

export function isMailRouteParam(segment: string): boolean {
  return (
    segment === `filter:${FolderFilter.Flagged}` ||
    segment === `filter:${FolderFilter.Unseen}` ||
    isSortByParam(segment) ||
    isSortOrderParam(segment) ||
    isPageParam(segment) ||
    isMessageParam(segment) ||
    segment.startsWith('custom:')
  )
}

export function encodeMailRouteFolderSegment(folderFullName: string): string {
  return folderFullName.replace(/\//g, '%2F')
}

export function decodeMailRouteFolderSegment(segment: string): string {
  return segment.replace(/%2F/gi, '/')
}

export function consumeMailRouteFolderSegments(
  segments: string[],
  startIndex: number,
  hasFolder?: (fullName: string) => boolean,
): { folderFullName: string; nextIndex: number } {
  if (startIndex >= segments.length || isMailRouteParam(segments[startIndex] ?? '')) {
    return { folderFullName: '', nextIndex: startIndex }
  }

  let index = startIndex
  let folderFullName = decodeMailRouteFolderSegment(segments[index] ?? '')
  index += 1

  if (!hasFolder) {
    return { folderFullName, nextIndex: index }
  }

  while (index < segments.length && !isMailRouteParam(segments[index] ?? '')) {
    const candidate = `${folderFullName}/${decodeMailRouteFolderSegment(segments[index] ?? '')}`

    if (hasFolder(candidate)) {
      folderFullName = candidate
      index += 1
      continue
    }

    break
  }

  return { folderFullName, nextIndex: index }
}

export function parseMailRouteSegments(
  segments: string[],
  defaultInboxFullName: string,
  defaultSortBy = 'arrival',
  defaultSortOrder: SortOrderValue = 1,
  hasFolder?: (fullName: string) => boolean,
): MailRouteState {
  let index = 0
  const accountHash = segments[index] ?? ''
  index += accountHash ? 1 : 0

  const folderRoute = consumeMailRouteFolderSegments(segments, index, hasFolder)
  let folderFullName = folderRoute.folderFullName
  index = folderRoute.nextIndex

  let filters = ''
  let sortBy = defaultSortBy
  let sortOrder = defaultSortOrder
  let page = 1
  let uid = ''
  let search = ''
  let customAction = ''

  if (segments[index] === `filter:${FolderFilter.Flagged}`) {
    filters = FolderFilter.Flagged
    index += 1
  } else if (segments[index] === `filter:${FolderFilter.Unseen}`) {
    filters = FolderFilter.Unseen
    index += 1
  }

  const sortBySegment = segments[index]
  if (sortBySegment && isSortByParam(sortBySegment)) {
    sortBy = sortBySegment.slice('sortby:'.length) || defaultSortBy
    index += 1
  }

  const sortOrderSegment = segments[index]
  if (sortOrderSegment && isSortOrderParam(sortOrderSegment)) {
    const parsed = Number(sortOrderSegment.slice('sortorder:'.length))
    sortOrder = parsed === 0 ? 0 : 1
    index += 1
  }

  const pageSegment = segments[index]
  if (pageSegment && isPageParam(pageSegment)) {
    page = Number(pageSegment.slice(1)) || 1
    index += 1
  }

  const messageSegment = segments[index]
  if (messageSegment && isMessageParam(messageSegment)) {
    uid = decodeMailRouteFolderSegment(parseMessageRouteUid(messageSegment))
    index += 1
  }

  while (index < segments.length) {
    const segment = segments[index]

    if (!segment) {
      index += 1
      continue
    }

    if (segment.startsWith('custom:')) {
      customAction = segment.slice('custom:'.length)
      index += 1
      continue
    }

    if (search === '') {
      search = decodeMailRouteFolderSegment(segment)
    }

    index += 1
  }

  if (!folderFullName) {
    folderFullName = defaultInboxFullName
  }

  return {
    accountHash,
    folderFullName,
    filters,
    sortBy,
    sortOrder,
    page,
    uid,
    search,
    customAction,
  }
}

/**
 * Legacy `correctSearchFromParams`: keep Starred search aligned with
 * AllowChangeStarredMessagesSource + StarredMessagesSource.
 */
export function correctStarredSearchFromParams(
  filters: string,
  search: string,
  settings: Pick<
    MailModuleSettings,
    'allowChangeStarredMessagesSource' | 'starredMessagesSource'
  >,
): string {
  if (filters !== FolderFilter.Flagged || !settings.allowChangeStarredMessagesSource) {
    return search
  }

  const hasFoldersAll = /(^|\s)folders:all(\s|$)/.test(search)

  if (hasFoldersAll) {
    if (settings.starredMessagesSource === StarredMessagesSource.InboxOnly) {
      return search.replace(/\s*folders:all\s*/g, ' ').trim()
    }

    return search
  }

  if (settings.starredMessagesSource === StarredMessagesSource.AllFolders) {
    return `${search} folders:all`.trim()
  }

  return search
}

export function buildMailboxHashSegments(
  accountHash: string,
  folderFullName: string,
  options: {
    filters?: string
    sortBy?: string
    sortOrder?: SortOrderValue
    page?: number
    search?: string
    uid?: string
    customAction?: string
  } = {},
): string[] {
  const segments = ['mail', accountHash]

  if (folderFullName) {
    segments.push(encodeMailRouteFolderSegment(folderFullName))
  }

  if (options.filters) {
    segments.push(`filter:${options.filters}`)
  }

  if (options.sortBy) {
    segments.push(`sortby:${options.sortBy}`)
  }

  if (options.sortOrder != null) {
    segments.push(`sortorder:${options.sortOrder}`)
  }

  if (options.page && options.page > 1) {
    segments.push(`p${options.page}`)
  }

  if (options.uid) {
    segments.push(`msg${encodeMailRouteFolderSegment(options.uid)}`)
  }

  if (options.search) {
    segments.push(encodeMailRouteFolderSegment(options.search))
  }

  if (options.customAction) {
    segments.push(`custom:${options.customAction}`)
  }

  return segments
}

export function buildMailboxHash(
  accountHash: string,
  folderFullName: string,
  options: {
    filters?: string
    sortBy?: string
    sortOrder?: SortOrderValue
    page?: number
    search?: string
    uid?: string
    customAction?: string
  } = {},
): string {
  const segments = buildMailboxHashSegments(accountHash, folderFullName, options)

  return `#/${segments.join('/')}`
}

export function buildMailboxPath(
  accountHash: string,
  folderFullName: string,
  options: {
    filters?: string
    sortBy?: string
    sortOrder?: SortOrderValue
    page?: number
    search?: string
    uid?: string
    customAction?: string
  } = {},
): string {
  return `/${buildMailboxHashSegments(accountHash, folderFullName, options).join('/')}`
}

export function buildFolderRoutingPath(
  accountHash: string,
  folder: MailFolder,
  settings: MailModuleSettings,
): string {
  if (folder.isVirtual && folder.type === FolderType.Starred) {
    let search = ''

    if (
      settings.allowChangeStarredMessagesSource &&
      settings.starredMessagesSource === StarredMessagesSource.AllFolders
    ) {
      search = 'folders:all'
    }

    return buildMailboxPath(accountHash, folder.fullName, {
      filters: FolderFilter.Flagged,
      search,
    })
  }

  return buildMailboxPath(accountHash, folder.fullName)
}

export function buildFolderRoutingHash(
  accountHash: string,
  folder: MailFolder,
  settings: MailModuleSettings,
): string {
  return `#${buildFolderRoutingPath(accountHash, folder, settings)}`
}

export function resolveSelectedFolderKey(
  route: MailRouteState,
  inboxFullName: string,
): string {
  if (route.folderFullName === UNIFIED_INBOX_FULL_NAME) {
    return UNIFIED_INBOX_FULL_NAME
  }

  if (route.filters === FolderFilter.Flagged && route.folderFullName === inboxFullName) {
    return `${inboxFullName}::starred`
  }

  return route.folderFullName
}

export function buildManageFoldersHash(accountHash: string): string {
  return `#/settings/mail-accounts/account/${accountHash}/folders`
}

export function getDefaultMailHash(): string {
  return getMailHash().replace('#mail', '#/mail')
}
