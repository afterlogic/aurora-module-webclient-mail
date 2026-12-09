export interface MailAccount {
  AccountID: number
  Email: string
  FriendlyName: string
  IncomingLogin: string
  IncludeInUnifiedMailbox: boolean
  AllowManageFolders: boolean
  UseThreading: boolean
  Signature: string
  UseSignature: boolean
  AllowUseIdentities: boolean
  SaveRepliesToCurrFolder: boolean
  EnableAllowBlockLists: boolean
}
