import { t } from '@/commons/i18n/i18n'

import { FolderType } from '../config/folderTypes'
import type { MailFolder } from './mailFolder'
import { flattenMailFolders } from './parseMailFolders'

export function isSettingsSystemFolder(folder: MailFolder): boolean {
  return folder.type !== FolderType.User
}

export function canSubscribeSettingsFolder(
  folder: MailFolder,
  ignoreImapSubscription: boolean,
): boolean {
  return (
    !ignoreImapSubscription &&
    !isSettingsSystemFolder(folder) &&
    folder.exists &&
    folder.selectable
  )
}

export function canDeleteSettingsFolder(folder: MailFolder): boolean {
  return (
    !isSettingsSystemFolder(folder) &&
    folder.hasExtendedInfo &&
    folder.messageCount === 0 &&
    folder.children.length === 0
  )
}

export function canRenameSettingsFolder(folder: MailFolder): boolean {
  return !isSettingsSystemFolder(folder) && folder.exists
}

export function isTemplateFolderTriggerVisible(
  folder: MailFolder,
  allowTemplateFolders: boolean,
): boolean {
  return (
    allowTemplateFolders &&
    ((folder.selectable && !isSettingsSystemFolder(folder)) || folder.isTemplateStorage)
  )
}

export function getFolderUsedAsLabel(folder: MailFolder): string {
  switch (folder.type) {
    case FolderType.Inbox:
      return t('MAILWEBCLIENT/LABEL_USED_AS_INBOX')
    case FolderType.Sent:
      return t('MAILWEBCLIENT/LABEL_USED_AS_SENT')
    case FolderType.Drafts:
      return t('MAILWEBCLIENT/LABEL_USED_AS_DRAFTS')
    case FolderType.Trash:
      return t('MAILWEBCLIENT/LABEL_USED_AS_TRASH')
    case FolderType.Spam:
      return t('MAILWEBCLIENT/LABEL_USED_AS_SPAM')
    default:
      return ''
  }
}

export function flattenFolderFullNames(folders: MailFolder[]): string[] {
  const names: string[] = []

  for (const folder of folders) {
    if (!folder.isVirtual) {
      names.push(folder.fullName)
    }

    if (folder.children.length > 0) {
      names.push(...flattenFolderFullNames(folder.children))
    }
  }

  return names
}

const FOLDER_OPTION_DEEP_PREFIX = '\u00A0\u00A0\u00A0\u00A0'

export interface FolderSelectOption {
  fullName: string
  translatedDisplayName: string
  disabled?: boolean
}

export interface BuildFolderSelectOptionsParams {
  emptyOptionLabel?: string
  enableSystem?: boolean
  hideInbox?: boolean
  ignoreCanBeSelected?: boolean
  ignoreUnsubscribed?: boolean
  ignoreFolderFullNames?: string[]
}

function isFolderOptionDisabled(
  folder: MailFolder,
  params: Required<
    Pick<
      BuildFolderSelectOptionsParams,
      'enableSystem' | 'ignoreCanBeSelected' | 'ignoreUnsubscribed' | 'ignoreFolderFullNames'
    >
  >,
): boolean {
  if (!params.enableSystem && isSettingsSystemFolder(folder)) {
    return true
  }

  if (!params.ignoreCanBeSelected && !folder.selectable) {
    return true
  }

  if (!params.ignoreUnsubscribed && !folder.subscribed) {
    return true
  }

  return params.ignoreFolderFullNames.includes(folder.fullName)
}

function buildFolderSelectOptionsInternal(
  folders: MailFolder[],
  params: Required<
    Pick<
      BuildFolderSelectOptionsParams,
      'enableSystem' | 'hideInbox' | 'ignoreCanBeSelected' | 'ignoreUnsubscribed' | 'ignoreFolderFullNames'
    >
  >,
  level = 0,
): FolderSelectOption[] {
  const options: FolderSelectOption[] = []
  const prefix = level > 0 ? FOLDER_OPTION_DEEP_PREFIX.repeat(level) : ''

  for (const folder of folders) {
    if (folder.isVirtual || (params.hideInbox && folder.type === FolderType.Inbox)) {
      continue
    }

    options.push({
      fullName: folder.fullName,
      translatedDisplayName: `${prefix}${folder.name}`,
      disabled: isFolderOptionDisabled(folder, params),
    })

    if (folder.children.length > 0) {
      options.push(...buildFolderSelectOptionsInternal(folder.children, params, level + 1))
    }
  }

  return options
}

export function buildFolderSelectOptions(
  folders: MailFolder[],
  params: BuildFolderSelectOptionsParams = {},
): FolderSelectOption[] {
  const normalizedParams = {
    enableSystem: params.enableSystem ?? true,
    hideInbox: params.hideInbox ?? false,
    ignoreCanBeSelected: params.ignoreCanBeSelected ?? true,
    ignoreUnsubscribed: params.ignoreUnsubscribed ?? false,
    ignoreFolderFullNames: params.ignoreFolderFullNames ?? [],
  }
  const options = buildFolderSelectOptionsInternal(folders, normalizedParams)

  if (params.emptyOptionLabel) {
    options.unshift({
      fullName: '',
      translatedDisplayName: params.emptyOptionLabel,
      disabled: false,
    })
  }

  return options
}

export function buildFolderSelectOptionsForEdit(
  folders: MailFolder[],
  ignoreFullName: string,
): FolderSelectOption[] {
  return buildFolderSelectOptions(folders, {
    emptyOptionLabel: t('MAILWEBCLIENT/LABEL_NO_PARENT_FOLDER'),
    enableSystem: true,
    ignoreCanBeSelected: true,
    ignoreFolderFullNames: [ignoreFullName],
  })
}

export function buildSystemFolderSelectOptions(folders: MailFolder[]): FolderSelectOption[] {
  return buildFolderSelectOptions(folders, {
    emptyOptionLabel: t('MAILWEBCLIENT/LABEL_NO_FOLDER_USAGE_ASSIGNED'),
    enableSystem: false,
    ignoreCanBeSelected: false,
    ignoreUnsubscribed: false,
  })
}

export function getAssignedSystemFolderFullNames(folders: MailFolder[]): {
  sent: string
  drafts: string
  trash: string
  spam: string
} {
  const flat = flattenMailFolders(folders)
  const findByType = (type: (typeof FolderType)[keyof typeof FolderType]): string =>
    flat.find((folder) => !folder.isVirtual && folder.type === type)?.fullName ?? ''

  return {
    sent: findByType(FolderType.Sent),
    drafts: findByType(FolderType.Drafts),
    trash: findByType(FolderType.Trash),
    spam: findByType(FolderType.Spam),
  }
}

function cloneFolderTree(folders: MailFolder[]): MailFolder[] {
  return folders.map((folder) => ({
    ...folder,
    children: cloneFolderTree(folder.children),
  }))
}

function findParentList(
  fullName: string,
  parentList: MailFolder[],
): { list: MailFolder[]; index: number } | null {
  const index = parentList.findIndex((folder) => folder.fullName === fullName)

  if (index >= 0) {
    return { list: parentList, index }
  }

  for (const folder of parentList) {
    const found = findParentList(fullName, folder.children)

    if (found) {
      return found
    }
  }

  return null
}

/**
 * Reorders a folder among its siblings only — matches legacy knockout-sortable
 * with per-parent `connectClass` (root uses `first_sortable_container`, nested
 * lists use the parent folder's fullNameHash). Nesting/parent changes are done
 * via Edit Folder popup, not drag-and-drop.
 */
export function reorderFolderAmongSiblings(
  folders: MailFolder[],
  draggedFullName: string,
  targetFullName: string,
  placeAfter: boolean,
): MailFolder[] | null {
  if (draggedFullName === targetFullName) {
    return null
  }

  const cloned = cloneFolderTree(folders)
  const dragged = findParentList(draggedFullName, cloned)
  const target = findParentList(targetFullName, cloned)

  if (!dragged || !target || dragged.list !== target.list) {
    return null
  }

  const draggedFolder = dragged.list[dragged.index]

  if (!draggedFolder) {
    return null
  }

  dragged.list.splice(dragged.index, 1)

  let insertIndex = dragged.list.findIndex((folder) => folder.fullName === targetFullName)

  if (insertIndex < 0) {
    return null
  }

  if (placeAfter) {
    insertIndex += 1
  }

  dragged.list.splice(insertIndex, 0, draggedFolder)

  return cloned
}
