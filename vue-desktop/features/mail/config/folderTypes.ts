export const FolderType = {
  Inbox: 1,
  Sent: 2,
  Drafts: 3,
  Spam: 4,
  Trash: 5,
  Virus: 6,
  Starred: 7,
  Template: 8,
  System: 9,
  User: 10,
  AllInboxes: 11,
} as const

export type FolderTypeValue = (typeof FolderType)[keyof typeof FolderType]

export const FolderFilter = {
  Flagged: 'flagged',
  Unseen: 'unseen',
} as const

export type FolderFilterValue = (typeof FolderFilter)[keyof typeof FolderFilter]

export const UNIFIED_INBOX_FULL_NAME = '__unified__inbox__'
