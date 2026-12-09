import type { FolderTypeValue } from '../config/folderTypes'

export interface MailFolderCounts {
  messageCount: number
  unseenMessageCount: number
  uidNext: string
  hash: string
}

export interface MailFolder {
  accountId: number
  name: string
  fullName: string
  fullNameHash: string
  parentFullName: string
  parentDisplayFullName: string
  delimiter: string
  type: FolderTypeValue
  isTemplateStorage: boolean
  isNamespace: boolean
  isVirtual: boolean
  displayedLevel: number
  subscribed: boolean
  selectable: boolean
  exists: boolean
  alwaysRefresh: boolean
  messageCount: number
  unseenMessageCount: number
  uidNext: string
  hash: string
  subfoldersMessagesCount: number
  hasExtendedInfo: boolean
  showTotalInsteadUnseenCount: boolean
  isScheduledStorage: boolean
  isNotesStorage: boolean
  children: MailFolder[]
}

export interface MailFolderTree {
  accountId: number
  namespaceFolder: string
  delimiter: string
  collection: MailFolder[]
  inboxFolder: MailFolder | null
  starredFolder: MailFolder | null
  namedCollection: Record<string, MailFolder>
}
