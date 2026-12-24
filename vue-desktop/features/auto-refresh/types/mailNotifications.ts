export interface MailNewMessageInfo {
  uid: string
  accountId?: number
  folder: string
  subject: string
  from: string
}

export interface MailFolderCountsPayload {
  Counts?: Record<string, number[]>
  Unified?: number[]
  Accounts?: Array<{ AccountId: number; Counts: Record<string, number[]> }>
}
