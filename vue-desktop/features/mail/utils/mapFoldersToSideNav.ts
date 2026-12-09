import type { SideNavItem } from '@/commons/composables/sideNav.types'

import type { MailModuleSettings } from '@/commons/store'
import { FolderType, UNIFIED_INBOX_FULL_NAME } from '../config/folderTypes'
import type { MailFolder } from './mailFolder'
import {
  canFolderBeSelected,
  canFolderExpand,
  countCollapsedSubfolderUnseen,
  getFolderDisplayName,
  getFolderIconClass,
  getFolderItemCssClass,
  getFolderStorageKey,
  getUnseenCountToShow,
  isFolderVisible,
  shouldShowTotalCount,
  shouldShowUnseenCount,
} from './mailFolderDisplay'

export interface MapFoldersToSideNavOptions {
  folders: MailFolder[]
  settings: MailModuleSettings
  expandedFolderFullNames: Set<string>
  selectedFolderKey: string
}

function mapFolderToSideNavItem(
  folder: MailFolder,
  options: MapFoldersToSideNavOptions,
): SideNavItem | null {
  if (!isFolderVisible(folder)) {
    return null
  }

  const storageKey = getFolderStorageKey(folder)
  const expanded = options.expandedFolderFullNames.has(folder.fullName)
  const selectable = canFolderBeSelected(folder)
  const accordion = canFolderExpand(folder)
  const subfoldersMessagesCount = countCollapsedSubfolderUnseen(folder, expanded)
  const folderWithCounts: MailFolder = {
    ...folder,
    subfoldersMessagesCount,
  }
  const unseenToShow = getUnseenCountToShow(folderWithCounts, expanded)
  const children = folder.children
    .map((child) => mapFolderToSideNavItem(child, options))
    .filter((child): child is SideNavItem => child != null)

  return {
    id: storageKey,
    label: getFolderDisplayName(folder),
    iconClass: getFolderIconClass(folder),
    selected: options.selectedFolderKey === storageKey,
    selectable,
    expanded,
    accordion,
    level: folder.displayedLevel + 1,
    cssClass: getFolderItemCssClass(folder, {
      selected: options.selectedFolderKey === storageKey,
      expanded,
      selectable,
      accordion,
    }),
    counts: {
      total: folder.messageCount,
      unseen: unseenToShow,
    },
    showTotalCount: shouldShowTotalCount(folder, options.settings),
    showUnseenCount: shouldShowUnseenCount(folder, unseenToShow),
    children,
  }
}

export function mapFoldersToSideNavItems(options: MapFoldersToSideNavOptions): SideNavItem[] {
  return options.folders
    .map((folder) => mapFolderToSideNavItem(folder, options))
    .filter((item): item is SideNavItem => item != null)
}

export function mapUnifiedInboxToSideNavItem(
  folder: MailFolder,
  selectedFolderKey: string,
): SideNavItem {
  return {
    id: UNIFIED_INBOX_FULL_NAME,
    label: getFolderDisplayName(folder),
    iconClass: `type${FolderType.Inbox}`,
    selected: selectedFolderKey === UNIFIED_INBOX_FULL_NAME,
    selectable: true,
    level: 1,
    counts: {
      total: folder.messageCount,
      unseen: folder.unseenMessageCount,
    },
    showTotalCount: false,
    showUnseenCount: folder.unseenMessageCount > 0,
  }
}
