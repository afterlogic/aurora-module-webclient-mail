import { t } from '@/commons/i18n/i18n'
  import { isMobileView } from '@/commons/utils/settings'

import type { MailModuleSettings } from '@/commons/store'
import { FolderType } from '../config/folderTypes'
import type { MailFolder } from './mailFolder'

export function getFolderStorageKey(folder: MailFolder): string {
  if (folder.isVirtual && folder.type === FolderType.Starred) {
    return `${folder.fullName}::starred`
  }

  return folder.fullName
}

export function getFolderDisplayName(folder: MailFolder): string {
  if (folder.isNotesStorage) {
    return t('MAILNOTESPLUGIN/LABEL_FOLDER_NOTES')
  }

  if (folder.isScheduledStorage) {
    return t('MAILSCHEDULEDMESSAGES/LABEL_FOLDER_SCHEDULED')
  }

  if (folder.type === FolderType.AllInboxes) {
    return t('MAILWEBCLIENT/LABEL_FOLDER_ALL_INBOXES')
  }

  switch (folder.type) {
    case FolderType.Inbox:
      return t('MAILWEBCLIENT/LABEL_FOLDER_INBOX')
    case FolderType.Sent:
      return t('MAILWEBCLIENT/LABEL_FOLDER_SENT')
    case FolderType.Drafts:
      return t('MAILWEBCLIENT/LABEL_FOLDER_DRAFTS')
    case FolderType.Trash:
      return t('MAILWEBCLIENT/LABEL_FOLDER_TRASH')
    case FolderType.Spam:
      return t('MAILWEBCLIENT/LABEL_FOLDER_SPAM')
    case FolderType.Starred:
      return t('MAILWEBCLIENT/LABEL_FOLDER_STARRED')
    default:
      return folder.name
  }
}

export function isFolderVisible(folder: MailFolder): boolean {
  if (folder.subscribed) {
    return true
  }

  if (folder.type !== FolderType.User) {
    return true
  }

  return folder.children.some((child) => child.subscribed)
}

export function canFolderBeSelected(folder: MailFolder): boolean {
  return folder.exists && folder.selectable && folder.subscribed
}

export function canFolderBeMovedTo(folder: MailFolder): boolean {
  return (
    canFolderBeSelected(folder) &&
    !folder.isVirtual &&
    folder.type !== FolderType.AllInboxes &&
    !folder.isScheduledStorage &&
    !folder.isNotesStorage
  )
}

export function hasSubscribedChildren(folder: MailFolder): boolean {
  return folder.children.some((child) => child.subscribed)
}

export function canFolderExpand(folder: MailFolder): boolean {
  return !folder.isNamespace && hasSubscribedChildren(folder)
}

export function canFolderAcceptMessageDrop(
  folder: MailFolder,
  selectedFolderKey: string,
): boolean {
  if (folder.isVirtual || folder.type === FolderType.AllInboxes) {
    return false
  }

  const storageKey = getFolderStorageKey(folder)

  if (storageKey === selectedFolderKey) {
    return false
  }

  if (folder.isScheduledStorage || folder.isNotesStorage) {
    return false
  }

  return canFolderBeSelected(folder)
}

export function canDragMessagesFromFolder(folder: MailFolder | null): boolean {
  if (!folder) {
    return false
  }

  if (folder.isScheduledStorage || folder.isNotesStorage) {
    return false
  }

  return folder.type !== FolderType.AllInboxes
}

export function getFolderIconClass(folder: MailFolder): string | string[] {
  if (folder.isVirtual && folder.type === FolderType.Starred) {
    return `type${FolderType.Starred}`
  }

  return [`type${folder.type}`, folder.name]
}

export function getUnseenCountToShow(
  folder: MailFolder,
  expanded: boolean,
): number {
  if (!isMobileView() && canFolderExpand(folder) && !expanded) {
    return folder.unseenMessageCount + folder.subfoldersMessagesCount
  }

  return folder.unseenMessageCount
}

export function shouldShowUnseenCount(folder: MailFolder, unseenToShow: number): boolean {
  return (
    unseenToShow > 0 &&
    folder.type !== FolderType.Drafts &&
    folder.type !== FolderType.Starred &&
    !folder.isVirtual &&
    !folder.showTotalInsteadUnseenCount
  )
}

export function shouldShowTotalCount(
  folder: MailFolder,
  settings: MailModuleSettings,
): boolean {
  return (
    folder.messageCount > 0 &&
    (folder.type === FolderType.Drafts ||
      folder.showTotalInsteadUnseenCount ||
      (settings.allowShowMessagesCountInFolderList && settings.showMessagesCountInFolderList))
  )
}

export function countCollapsedSubfolderUnseen(
  folder: MailFolder,
  isExpanded: boolean,
): number {
  if (isExpanded || folder.isNamespace) {
    return 0
  }

  const unseenCounts: number[] = []

  function walk(items: MailFolder[]): void {
    for (const child of items) {
      if (!child.subscribed) {
        continue
      }

      unseenCounts.push(child.unseenMessageCount)

      if (child.children.length > 0) {
        walk(child.children)
      }
    }
  }

  walk(folder.children)

  return unseenCounts.reduce((sum, value) => sum + value, 0)
}

export function getFolderItemCssClass(
  folder: MailFolder,
  options: {
    selected: boolean
    expanded: boolean
    selectable: boolean
    accordion: boolean
  },
): Record<string, boolean> {
  const level = folder.displayedLevel + 1

  return {
    [`folder-level${level}`]: level > 0,
    [folder.name]: true,
    selected: options.selected,
    canSelect: options.selectable,
    canNotSelect: !options.selectable,
    exists: folder.exists,
    subscribed: folder.subscribed,
    system: folder.type !== FolderType.User,
    user: folder.type === FolderType.User,
    virtualEmpty: folder.isVirtual && folder.messageCount === 0,
    accordion: options.accordion,
    expanded: options.expanded,
    collapsed: options.accordion && !options.expanded,
    folder_no_subfolders: !options.accordion,
    folder_no_messages: folder.hasExtendedInfo && folder.messageCount === 0,
  }
}
