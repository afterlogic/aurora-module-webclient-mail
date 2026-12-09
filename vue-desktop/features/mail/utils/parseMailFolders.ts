import type { MailModuleSettings } from '@/commons/store'
import { FolderType, UNIFIED_INBOX_FULL_NAME } from '../config/folderTypes'
import type { FolderCountsMap } from './folderCountsCache'
import { resolveFolderCountEntry } from './folderCountsCache'
import type { MailFolder, MailFolderTree } from './mailFolder'

interface RawFolderExtended {
  UidNext?: number | string
  Hash?: string
  MessageCount?: number
  MessageUnseenCount?: number
}

interface RawFolder {
  '@Object'?: string
  Name?: string
  FullNameRaw?: string
  FullNameHash?: string
  Delimiter?: string
  Type?: number
  AlwaysRefresh?: boolean
  IsSubscribed?: boolean
  IsSelectable?: boolean
  Exists?: boolean
  Extended?: RawFolderExtended
  SubFolders?: {
    '@Collection'?: RawFolder[]
  }
}

interface RawFoldersResponse {
  Namespace?: string
  Folders?: {
    '@Collection'?: RawFolder[]
  }
}

function parseString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function parseIntValue(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value
  }

  if (typeof value === 'string' && value.length > 0) {
    const parsed = Number(value)

    return Number.isNaN(parsed) ? fallback : parsed
  }

  return fallback
}

function parseBoolean(value: unknown, fallback = false): boolean {
  if (value === true || value === 'true' || value === 'True') {
    return true
  }

  if (value === false || value === 'false' || value === 'False') {
    return false
  }

  return fallback
}

function resolveFolderType(rawType: number, settings: MailModuleSettings): number {
  if (!settings.allowTemplateFolders && rawType === FolderType.Template) {
    return FolderType.User
  }

  if (!settings.allowSpamFolder && rawType === FolderType.Spam) {
    return FolderType.User
  }

  return rawType
}

function createFolder(
  accountId: number,
  overrides: Partial<MailFolder> & Pick<MailFolder, 'name' | 'fullName' | 'type'>,
): MailFolder {
  return {
    accountId,
    name: overrides.name,
    fullName: overrides.fullName,
    fullNameHash: overrides.fullNameHash ?? '',
    parentFullName: overrides.parentFullName ?? '',
    parentDisplayFullName: overrides.parentDisplayFullName ?? '',
    delimiter: overrides.delimiter ?? '/',
    type: overrides.type,
    isTemplateStorage: overrides.isTemplateStorage ?? false,
    isNamespace: overrides.isNamespace ?? false,
    isVirtual: overrides.isVirtual ?? false,
    displayedLevel: overrides.displayedLevel ?? 0,
    subscribed: overrides.subscribed ?? true,
    selectable: overrides.selectable ?? true,
    exists: overrides.exists ?? true,
    alwaysRefresh: overrides.alwaysRefresh ?? false,
    messageCount: overrides.messageCount ?? 0,
    unseenMessageCount: overrides.unseenMessageCount ?? 0,
    uidNext: overrides.uidNext ?? '',
    hash: overrides.hash ?? '',
    subfoldersMessagesCount: overrides.subfoldersMessagesCount ?? 0,
    hasExtendedInfo: overrides.hasExtendedInfo ?? false,
    showTotalInsteadUnseenCount: overrides.showTotalInsteadUnseenCount ?? false,
    isScheduledStorage: overrides.isScheduledStorage ?? false,
    isNotesStorage: overrides.isNotesStorage ?? false,
    children: overrides.children ?? [],
  }
}

function applyExtendedInfo(folder: MailFolder, extended: RawFolderExtended | undefined): void {
  if (!extended) {
    return
  }

  folder.hasExtendedInfo = true
  folder.messageCount = parseIntValue(extended.MessageCount, 0)
  folder.unseenMessageCount = parseIntValue(extended.MessageUnseenCount, 0)
  folder.uidNext = String(extended.UidNext ?? '')
  folder.hash = String(extended.Hash ?? '')
}

function createStarredFolder(
  accountId: number,
  inboxFullName: string,
  level: number,
  starredMessageCount: number,
): MailFolder {
  return createFolder(accountId, {
    name: 'starred',
    fullName: inboxFullName,
    type: FolderType.Starred,
    isVirtual: true,
    displayedLevel: level,
    selectable: true,
    subscribed: true,
    exists: true,
    messageCount: starredMessageCount,
    hasExtendedInfo: starredMessageCount > 0,
  })
}

function createUnifiedInboxFolder(): MailFolder {
  return createFolder(0, {
    name: UNIFIED_INBOX_FULL_NAME,
    fullName: UNIFIED_INBOX_FULL_NAME,
    type: FolderType.AllInboxes,
    isVirtual: false,
    displayedLevel: 0,
    selectable: true,
    subscribed: true,
    exists: true,
    alwaysRefresh: true,
    hasExtendedInfo: false,
  })
}

function parseRecursively(
  accountId: number,
  rawCollection: RawFolder[] | undefined,
  settings: MailModuleSettings,
  namespaceFolder: string,
  level: number,
  parentFullName: string,
  parentDisplayFullName: string,
  tree: MailFolderTree,
  previousStarredCount: number,
): MailFolder[] {
  if (!Array.isArray(rawCollection)) {
    return []
  }

  level++

  const parsedCollection: MailFolder[] = []

  for (const rawFolder of rawCollection) {
    if (rawFolder['@Object'] !== 'Object/Folder') {
      continue
    }

    const name = parseString(rawFolder.Name)
    const fullName = parseString(rawFolder.FullNameRaw)
    const type = resolveFolderType(parseIntValue(rawFolder.Type, FolderType.User), settings)
    const folder = createFolder(accountId, {
      name,
      fullName,
      fullNameHash: parseString(rawFolder.FullNameHash),
      parentFullName,
      parentDisplayFullName,
      delimiter: parseString(rawFolder.Delimiter, '/'),
      type: type as MailFolder['type'],
      isTemplateStorage: type === FolderType.Template,
      isNamespace: namespaceFolder === fullName,
      displayedLevel: level,
      subscribed: settings.ignoreImapSubscription
        ? true
        : parseBoolean(rawFolder.IsSubscribed, true),
      selectable: parseBoolean(rawFolder.IsSelectable, true),
      exists: parseBoolean(rawFolder.Exists, true),
      alwaysRefresh: settings.allowAlwaysRefreshFolders && parseBoolean(rawFolder.AlwaysRefresh, false),
      children: [],
    })

    applyExtendedInfo(folder, rawFolder.Extended)

    if (type === FolderType.Inbox) {
      tree.inboxFolder = folder
      tree.delimiter = folder.delimiter
    }

    tree.namedCollection[folder.fullName] = folder

    const rawSubfolders = rawFolder.SubFolders?.['@Collection']
    let childFolders: MailFolder[] = []

    if (rawSubfolders == null && type === FolderType.Inbox) {
      folder.children = []
      tree.starredFolder = createStarredFolder(
        accountId,
        folder.fullName,
        level,
        previousStarredCount,
      )
      tree.namedCollection[`${folder.fullName}::starred`] = tree.starredFolder
      parsedCollection.push(folder)
      if (tree.starredFolder) {
        parsedCollection.push(tree.starredFolder)
      }
      continue
    }

    if (rawSubfolders != null) {
      const childLevel = folder.isNamespace && type === FolderType.Inbox ? level - 1 : level
      const childParentFullName = folder.fullName
      const childParentDisplayFullName =
        folder.parentDisplayFullName !== ''
          ? `${folder.parentDisplayFullName}${folder.delimiter}${folder.name}`
          : folder.name

      childFolders = parseRecursively(
        accountId,
        rawSubfolders,
        settings,
        namespaceFolder,
        childLevel,
        childParentFullName,
        childParentDisplayFullName,
        tree,
        previousStarredCount,
      )

      if (type === FolderType.Inbox) {
        tree.starredFolder = createStarredFolder(
          accountId,
          folder.fullName,
          level,
          previousStarredCount,
        )
        tree.namedCollection[`${folder.fullName}::starred`] = tree.starredFolder

        if (folder.isNamespace) {
          if (tree.starredFolder) {
            childFolders.unshift(tree.starredFolder)
          }
        } else if (tree.starredFolder) {
          parsedCollection.push(folder)
          parsedCollection.push(tree.starredFolder)
          folder.children = childFolders
          continue
        }
      }

      folder.children = childFolders
    } else {
      folder.children = []
    }

    parsedCollection.push(folder)
  }

  return parsedCollection
}

export function parseMailFoldersResponse(
  accountId: number,
  response: unknown,
  settings: MailModuleSettings,
  previousStarredCount = 0,
): MailFolderTree {
  const data = (response ?? {}) as RawFoldersResponse
  const namespace = parseString(data.Namespace)

  const tree: MailFolderTree = {
    accountId,
    namespaceFolder:
      namespace.length > 0 ? namespace.substring(0, namespace.length - 1) : '',
    delimiter: '/',
    collection: [],
    inboxFolder: null,
    starredFolder: null,
    namedCollection: {},
  }

  tree.collection = parseRecursively(
    accountId,
    data.Folders?.['@Collection'],
    settings,
    tree.namespaceFolder,
    -1,
    '',
    '',
    tree,
    previousStarredCount,
  )

  return tree
}

export function createUnifiedInboxFolderTree(): MailFolder {
  return createUnifiedInboxFolder()
}

export function flattenMailFolders(folders: MailFolder[]): MailFolder[] {
  const result: MailFolder[] = []

  function walk(items: MailFolder[]): void {
    for (const folder of items) {
      result.push(folder)

      if (folder.children.length > 0) {
        walk(folder.children)
      }
    }
  }

  walk(folders)

  return result
}

export function getFoldersWithoutCountInfo(folders: MailFolder[]): string[] {
  return flattenMailFolders(folders)
    .filter(
      (folder) =>
        !folder.isVirtual &&
        folder.selectable &&
        folder.subscribed &&
        !folder.hasExtendedInfo,
    )
    .map((folder) => folder.fullName)
}

export function applyFolderCounts(
  folders: MailFolder[],
  counts: FolderCountsMap,
): MailFolder[] {
  function walk(items: MailFolder[]): MailFolder[] {
    return items.map((folder) => {
      const nextFolder: MailFolder = {
        ...folder,
        children: walk(folder.children),
      }

      // Virtual folders (e.g. Starred) reuse the inbox full name but must not inherit its counts.
      if (!folder.isVirtual) {
        const folderCounts = resolveFolderCountEntry(counts, folder.fullName)

        if (folderCounts) {
          nextFolder.messageCount = parseIntValue(folderCounts[0], 0)
          nextFolder.unseenMessageCount = parseIntValue(folderCounts[1], 0)
          nextFolder.uidNext = String(folderCounts[2] ?? '')
          nextFolder.hash = String(folderCounts[3] ?? '')
          nextFolder.hasExtendedInfo = true
        }
      }

      return nextFolder
    })
  }

  return walk(folders)
}
