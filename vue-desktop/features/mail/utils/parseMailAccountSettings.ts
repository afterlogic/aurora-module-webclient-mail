import { getAccountHash } from './accountHash'
import { isDefaultMailAccount } from './mailAccountsSettings'
import type {
  MailAccountExtended,
  MailAccountSettings,
  MailAlias,
  MailFetcher,
  MailIdentity,
  MailServer,
} from '../types/mailAccountSettings'

function readSection(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>
  }

  return {}
}

export function readBool(value: unknown, defaultValue: boolean): boolean {
  if (value === true || value === 'true' || value === 'True') {
    return true
  }

  if (value === false || value === 'false' || value === 'False') {
    return false
  }

  return defaultValue
}

function readInt(value: unknown, defaultValue = 0): number {
  const parsed = typeof value === 'number' ? value : Number(value)

  return Number.isFinite(parsed) ? Math.trunc(parsed) : defaultValue
}

function readString(value: unknown, defaultValue = ''): string {
  return typeof value === 'string' ? value : defaultValue
}

function normalizeSignature(signature: string): string {
  if (signature !== '' && !signature.startsWith('<')) {
    return `<div>${signature}</div>`
  }

  return signature
}

function parseMailServer(raw: unknown): MailServer {
  const record = readSection(raw)

  return {
    EntityId: readInt(record.EntityId),
    ServerId: readInt(record.ServerId),
    TenantId: readInt(record.TenantId),
    Name: readString(record.Name),
    IncomingServer: readString(record.IncomingServer),
    IncomingPort: readInt(record.IncomingPort, 143),
    IncomingUseSsl: readBool(record.IncomingUseSsl, false),
    OutgoingServer: readString(record.OutgoingServer),
    OutgoingPort: readInt(record.OutgoingPort, 25),
    OutgoingUseSsl: readBool(record.OutgoingUseSsl, false),
    Domains: readString(record.Domains),
    SmtpAuthType: readString(record.SmtpAuthType, '2'),
    SmtpLogin: readString(record.SmtpLogin),
    SmtpPassword: readString(record.SmtpPassword),
    EnableSieve: readBool(record.EnableSieve, false),
    SievePort: readInt(record.SievePort, 4190),
    EnableThreading: readBool(record.EnableThreading, false),
    UseFullEmailAddressAsLogin: readBool(record.UseFullEmailAddressAsLogin, true),
    SetExternalAccessServers: readBool(record.SetExternalAccessServers, false),
    ExternalAccessImapServer: readString(record.ExternalAccessImapServer),
    ExternalAccessImapPort: readInt(record.ExternalAccessImapPort, 143),
    ExternalAccessImapAlterPort: readInt(record.ExternalAccessImapAlterPort, 0),
    ExternalAccessImapUseSsl: readBool(record.ExternalAccessImapUseSsl, false),
    ExternalAccessPop3Server: readString(record.ExternalAccessPop3Server),
    ExternalAccessPop3Port: readInt(record.ExternalAccessPop3Port, 110),
    ExternalAccessPop3AlterPort: readInt(record.ExternalAccessPop3AlterPort, 0),
    ExternalAccessPop3UseSsl: readBool(record.ExternalAccessPop3UseSsl, false),
    ExternalAccessSmtpServer: readString(record.ExternalAccessSmtpServer),
    ExternalAccessSmtpPort: readInt(record.ExternalAccessSmtpPort, 25),
    ExternalAccessSmtpAlterPort: readInt(record.ExternalAccessSmtpAlterPort, 0),
    ExternalAccessSmtpUseSsl: readBool(record.ExternalAccessSmtpUseSsl, false),
    AllowToDelete: readBool(record.AllowToDelete, true),
    AllowEditDomains: readBool(record.AllowEditDomains, true),
    OwnerType: readString(record.OwnerType),
    OAuthEnable: readBool(record.OAuthEnable, false),
    OAuthName: readString(record.OAuthName),
    OAuthType: readString(record.OAuthType),
    OAuthIconUrl: readString(record.OAuthIconUrl),
  }
}

function parseMailAccountExtended(raw: unknown): MailAccountExtended {
  const record = readSection(raw)
  const aliasesRaw = record.Aliases
  const aliases = Array.isArray(aliasesRaw)
    ? aliasesRaw.filter((entry): entry is string => typeof entry === 'string' && entry !== '')
    : []

  return {
    AllowChangePasswordOnMailServer: readBool(record.AllowChangePasswordOnMailServer, false),
    Aliases: aliases,
  }
}

export function parseMailAccountSettings(raw: unknown): MailAccountSettings | null {
  if (!raw || typeof raw !== 'object') {
    return null
  }

  const record = raw as Record<string, unknown>
  const accountId = readInt(record.AccountID)
  const email = readString(record.Email)

  if (accountId <= 0 || email === '') {
    return null
  }

  const account: MailAccountSettings = {
    AccountID: accountId,
    Email: email,
    FriendlyName: readString(record.FriendlyName),
    IncomingLogin: readString(record.IncomingLogin),
    ServerId: readInt(record.ServerId),
    Server: parseMailServer(record.Server),
    Extend: parseMailAccountExtended(record.Extend),
    IncludeInUnifiedMailbox: readBool(record.IncludeInUnifiedMailbox, false),
    ShowUnifiedMailboxLabel: readBool(record.ShowUnifiedMailboxLabel, false),
    UnifiedMailboxLabelText: readString(record.UnifiedMailboxLabelText),
    UnifiedMailboxLabelColor: readString(record.UnifiedMailboxLabelColor),
    AllowManageFolders: readBool(record.AllowManageFolders, true),
    AllowForward: readBool(record.AllowForward, false),
    AllowAutoresponder: readBool(record.AllowAutoresponder, false),
    AllowFilters: readBool(record.AllowFilters, false),
    EnableAllowBlockLists: readBool(record.EnableAllowBlockLists, false),
    UseThreading: readBool(record.UseThreading, false),
    SaveRepliesToCurrFolder: readBool(record.SaveRepliesToCurrFolder, false),
    UseToAuthorize: readBool(record.UseToAuthorize, false),
    CanBeUsedToAuthorize: readBool(record.CanBeUsedToAuthorize, false),
    AllowUseIdentities: readBool(record.AllowUseIdentities, true),
    AllowEditSignature: readBool(record.AllowEditSignature, true),
    Signature: normalizeSignature(readString(record.Signature)),
    UseSignature: readBool(record.UseSignature, false),
    PasswordMightBeIncorrect: readBool(record.PasswordMightBeIncorrect, false),
    IsDefault: false,
    hash: getAccountHash(accountId, email),
  }

  account.IsDefault = isDefaultMailAccount(account)

  return account
}

export function parseMailAccountSettingsList(raw: unknown): MailAccountSettings[] {
  if (!Array.isArray(raw)) {
    return []
  }

  return raw
    .map((entry) => parseMailAccountSettings(entry))
    .filter((account): account is MailAccountSettings => account != null)
}

export function parseMailIdentity(raw: unknown, accountId: number): MailIdentity | null {
  if (!raw || typeof raw !== 'object') {
    return null
  }

  const record = raw as Record<string, unknown>
  const entityId = readInt(record.EntityId)

  if (entityId < 0) {
    return null
  }

  const identity: MailIdentity = {
    EntityId: entityId,
    IdAccount: readInt(record.IdAccount, accountId),
    Email: readString(record.Email),
    FriendlyName: readString(record.FriendlyName),
    Default: readBool(record.Default, false),
    AccountPart: readBool(record.AccountPart, false),
    Signature: normalizeSignature(readString(record.Signature)),
    UseSignature: readBool(record.UseSignature, false),
    hash: getAccountHash(accountId, `identity${entityId}`),
  }

  return identity
}

export function parseMailIdentities(raw: unknown, accountId: number): MailIdentity[] {
  if (!Array.isArray(raw)) {
    return []
  }

  return raw
    .map((entry) => parseMailIdentity(entry, accountId))
    .filter((identity): identity is MailIdentity => identity != null)
}

export function parseMailFetcher(raw: unknown): MailFetcher | null {
  if (!raw || typeof raw !== 'object') {
    return null
  }

  const record = raw as Record<string, unknown>
  const entityId = readInt(record.EntityId)
  const accountId = readInt(record.IdAccount)

  if (entityId <= 0 || accountId <= 0) {
    return null
  }

  return {
    EntityId: entityId,
    IdAccount: accountId,
    IsEnabled: readBool(record.IsEnabled, false),
    IsLocked: readBool(record.IsLocked, false),
    Email: readString(record.Email),
    Name: readString(record.Name),
    Folder: readString(record.Folder),
    UseSignature: readBool(record.UseSignature, false),
    Signature: normalizeSignature(readString(record.Signature)),
    IncomingServer: readString(record.IncomingServer),
    IncomingPort: readInt(record.IncomingPort, 110),
    IncomingUseSsl: readBool(record.IncomingUseSsl, false),
    IncomingLogin: readString(record.IncomingLogin),
    LeaveMessagesOnServer: readBool(record.LeaveMessagesOnServer, false),
    IsOutgoingEnabled: readBool(record.IsOutgoingEnabled, false),
    OutgoingServer: readString(record.OutgoingServer),
    OutgoingPort: readInt(record.OutgoingPort, 25),
    OutgoingUseSsl: readBool(record.OutgoingUseSsl, false),
    OutgoingUseAuth: readBool(record.OutgoingUseAuth, false),
    CheckInterval: readInt(record.CheckInterval, 0),
    hash: getAccountHash(accountId, `fetcher${entityId}`),
  }
}

export function parseMailFetchers(raw: unknown): MailFetcher[] {
  if (!Array.isArray(raw)) {
    return []
  }

  return raw
    .map((entry) => parseMailFetcher(entry))
    .filter((fetcher): fetcher is MailFetcher => fetcher != null)
}

export function parseMailAlias(raw: unknown): MailAlias | null {
  if (!raw || typeof raw !== 'object') {
    return null
  }

  const record = raw as Record<string, unknown>
  const entityId = readInt(record.EntityId)
  const accountId = readInt(record.IdAccount)

  if (entityId <= 0 || accountId <= 0) {
    return null
  }

  return {
    EntityId: entityId,
    IdAccount: accountId,
    Email: readString(record.Email),
    FriendlyName: readString(record.FriendlyName),
    Signature: normalizeSignature(readString(record.Signature)),
    UseSignature: readBool(record.UseSignature, false),
    hash: getAccountHash(accountId, `alias${entityId}`),
  }
}

export function parseMailAliases(raw: unknown): MailAlias[] {
  if (!Array.isArray(raw)) {
    return []
  }

  return raw
    .map((entry) => parseMailAlias(entry))
    .filter((alias): alias is MailAlias => alias != null)
}

export function parseMailServerList(raw: unknown): MailServer[] {
  if (!raw || typeof raw !== 'object') {
    return []
  }

  const record = raw as Record<string, unknown>
  const items = record.Items

  if (!Array.isArray(items)) {
    return []
  }

  return items.map((entry) => parseMailServer(entry))
}
