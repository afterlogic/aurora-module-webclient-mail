export type MailAccountsSelectionType = 'account' | 'identity' | 'fetcher' | 'alias'

export type MailAccountSettingsTabName =
  | 'properties'
  | 'unified'
  | 'folders'
  | 'forward'
  | 'autoresponder'
  | 'filters'
  | 'signature'
  | 'allow-block-lists'
  | 'incoming'
  | 'outgoing'

export interface MailServer {
  EntityId: number
  ServerId: number
  TenantId: number
  Name: string
  IncomingServer: string
  IncomingPort: number
  IncomingUseSsl: boolean
  OutgoingServer: string
  OutgoingPort: number
  OutgoingUseSsl: boolean
  Domains: string
  SmtpAuthType: string
  SmtpLogin: string
  SmtpPassword: string
  EnableSieve: boolean
  SievePort: number
  EnableThreading: boolean
  UseFullEmailAddressAsLogin: boolean
  SetExternalAccessServers: boolean
  ExternalAccessImapServer: string
  ExternalAccessImapPort: number
  ExternalAccessImapAlterPort: number
  ExternalAccessImapUseSsl: boolean
  ExternalAccessPop3Server: string
  ExternalAccessPop3Port: number
  ExternalAccessPop3AlterPort: number
  ExternalAccessPop3UseSsl: boolean
  ExternalAccessSmtpServer: string
  ExternalAccessSmtpPort: number
  ExternalAccessSmtpAlterPort: number
  ExternalAccessSmtpUseSsl: boolean
  AllowToDelete: boolean
  AllowEditDomains: boolean
  OwnerType: string
  OAuthEnable: boolean
  OAuthName: string
  OAuthType: string
  OAuthIconUrl: string
}

export interface MailAccountExtended {
  AllowChangePasswordOnMailServer: boolean
  /** Email strings from CpanelIntegrator (used by identity email select when OnlyUserEmailsInIdentities). */
  Aliases: string[]
}

export interface MailAccountSettings {
  AccountID: number
  Email: string
  FriendlyName: string
  IncomingLogin: string
  ServerId: number
  Server: MailServer
  Extend: MailAccountExtended
  IncludeInUnifiedMailbox: boolean
  ShowUnifiedMailboxLabel: boolean
  UnifiedMailboxLabelText: string
  UnifiedMailboxLabelColor: string
  AllowManageFolders: boolean
  AllowForward: boolean
  AllowAutoresponder: boolean
  AllowFilters: boolean
  EnableAllowBlockLists: boolean
  UseThreading: boolean
  SaveRepliesToCurrFolder: boolean
  UseToAuthorize: boolean
  CanBeUsedToAuthorize: boolean
  AllowUseIdentities: boolean
  AllowEditSignature: boolean
  Signature: string
  UseSignature: boolean
  PasswordMightBeIncorrect: boolean
  IsDefault: boolean
  hash: string
}

export interface MailIdentity {
  EntityId: number
  IdAccount: number
  Email: string
  FriendlyName: string
  Default: boolean
  AccountPart: boolean
  Signature: string
  UseSignature: boolean
  hash: string
}

export interface MailFetcher {
  EntityId: number
  IdAccount: number
  IsEnabled: boolean
  IsLocked: boolean
  Email: string
  Name: string
  Folder: string
  UseSignature: boolean
  Signature: string
  IncomingServer: string
  IncomingPort: number
  IncomingUseSsl: boolean
  IncomingLogin: string
  LeaveMessagesOnServer: boolean
  IsOutgoingEnabled: boolean
  OutgoingServer: string
  OutgoingPort: number
  OutgoingUseSsl: boolean
  OutgoingUseAuth: boolean
  CheckInterval: number
  hash: string
}

export interface MailAlias {
  EntityId: number
  IdAccount: number
  Email: string
  FriendlyName: string
  Signature: string
  UseSignature: boolean
  hash: string
}

export interface MailAccountListItem extends MailAccountSettings {
  Identities: MailIdentity[]
  Fetchers: MailFetcher[]
  Aliases: MailAlias[]
}

export interface MailForwardSettings {
  Enable: boolean
  Email: string
  KeepMessageCopy: boolean
}

export interface MailAutoresponderSettings {
  Enable: boolean
  Subject: string
  Message: string
  Scheduled: boolean
  /** Unix timestamp in seconds (legacy CAutoresponderModel.start). */
  Start: number | null
  /** Unix timestamp in seconds (legacy CAutoresponderModel.end). */
  End: number | null
}

export interface MailFilter {
  Enable: boolean
  Field: number
  Filter: string
  Condition: number
  Action: number
  FolderFullName: string
  Email: string
}

export interface MailAccountSpamSettings {
  SpamScore: number
  AllowList: string[]
  BlockList: string[]
}

export interface MailOAuthServerOption {
  Name: string
  Type: string
  IconUrl: string
}

export interface MailServerOption {
  Name: string
  Id: number
}

export interface MailAccountListItem extends MailAccountSettings {
  Identities: MailIdentity[]
  Fetchers: MailFetcher[]
  Aliases: MailAlias[]
}

export const UNIFIED_MAILBOX_COLORS = [
  '#f09650',
  '#f68987',
  '#6fd0ce',
  '#8fbce2',
  '#b9a4f5',
  '#f68dcf',
  '#d88adc',
  '#4afdb4',
  '#9da1ff',
  '#5cc9c9',
  '#77ca71',
  '#aec9c9',
] as const

export const FAKE_PASSWORD = 'xxxxxxxx'
