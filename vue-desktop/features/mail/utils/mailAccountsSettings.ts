import { getAppDataRevision } from '@/commons/utils/appDataRevision'
import { getRawSetting, isServerModuleAvailable } from '@/commons/utils/settings'
import { getUserPublicId } from '@/commons/utils/user'

import { hasMailAccount, parseMailSettingsFromBootstrap } from './mailSettings'
import type { MailAccountSettings } from '../types/mailAccountSettings'

/**
 * Legacy MailWebclient Settings.js client constants (not from Mail AppData).
 * Optional provider modules may be absent — that is a normal deployment state.
 */
export const FETCHERS_SERVER_MODULE_NAME = 'MtaConnector'
export const ALIASES_SERVER_MODULE_NAME = 'CpanelIntegrator'

function readSection(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>
  }

  return {}
}

function readBool(value: unknown, defaultValue: boolean): boolean {
  if (value === true || value === 'true' || value === 'True') {
    return true
  }

  if (value === false || value === 'false' || value === 'False') {
    return false
  }

  return defaultValue
}

/**
 * Touch AppData revision so callers inside Vue computeds re-evaluate after bootstrap updates.
 */
function dependOnAppData(): void {
  getAppDataRevision().value
}

/**
 * Legacy: AllowFetchers stays false unless AppData has a non-empty MtaConnector section
 * with AllowFetchers=true. Missing module ⇒ no AppData section ⇒ false.
 * Also requires the module to be listed in AvailableBackend/ClientModules.
 */
export function areMailFetchersAvailable(): boolean {
  dependOnAppData()

  if (!isServerModuleAvailable(FETCHERS_SERVER_MODULE_NAME)) {
    return false
  }

  const section = readSection(getRawSetting(FETCHERS_SERVER_MODULE_NAME))

  return readBool(section.AllowFetchers, false)
}

export function areMailAliasesAvailable(): boolean {
  dependOnAppData()

  if (!isServerModuleAvailable(ALIASES_SERVER_MODULE_NAME)) {
    return false
  }

  const section = readSection(getRawSetting(ALIASES_SERVER_MODULE_NAME))

  return readBool(section.AllowAliases, false)
}

export interface MailAccountsModuleSettings {
  allowAddAccounts: boolean
  allowMultiAccounts: boolean
  allowIdentities: boolean
  onlyUserEmailsInIdentities: boolean
  allowUnifiedInbox: boolean
  allowScheduledAutoresponder: boolean
  allowDefaultAccountForUser: boolean
  allowFetchers: boolean
  allowAliases: boolean
  fetchersServerModuleName: string
  aliasesServerModuleName: string
  allowTemplateFolders: boolean
  allowAlwaysRefreshFolders: boolean
  allowSpamFolder: boolean
  ignoreImapSubscription: boolean
  allowEditDomainsInServer: boolean
  showSingleMailChangePasswordInCommonSettings: boolean
  showSingleMailChangePasswordInSecuritySettings: boolean
}

export function parseMailAccountsModuleSettings(): MailAccountsModuleSettings {
  dependOnAppData()

  const mail = readSection(getRawSetting('Mail'))
  const mailWebclient = readSection(getRawSetting('MailWebclient'))
  const changePassword = readSection(getRawSetting('ChangePasswordWebclient'))

  return {
    allowAddAccounts: readBool(mail.AllowAddAccounts, false),
    allowMultiAccounts: readBool(mail.AllowMultiAccounts, false),
    allowIdentities: readBool(mail.AllowIdentities, false),
    onlyUserEmailsInIdentities: readBool(mail.OnlyUserEmailsInIdentities, false),
    allowUnifiedInbox: readBool(mail.AllowUnifiedInbox, true),
    allowScheduledAutoresponder: readBool(mail.AllowScheduledAutoresponder, false),
    allowDefaultAccountForUser: readBool(mail.AllowDefaultAccountForUser, true),
    allowFetchers: areMailFetchersAvailable(),
    allowAliases: areMailAliasesAvailable(),
    fetchersServerModuleName: FETCHERS_SERVER_MODULE_NAME,
    aliasesServerModuleName: ALIASES_SERVER_MODULE_NAME,
    // Legacy MailWebclient Settings.js reads these from the Mail AppData section.
    allowTemplateFolders: readBool(mail.AllowTemplateFolders, false),
    allowAlwaysRefreshFolders: readBool(mail.AllowAlwaysRefreshFolders, false),
    ignoreImapSubscription: readBool(mail.IgnoreImapSubscription, false),
    // Legacy MailWebclient Settings.js: AllowSpamFolder from MailWebclient AppData (default true).
    allowSpamFolder: readBool(mailWebclient.AllowSpamFolder, true),
    allowEditDomainsInServer: readBool(mail.AllowEditDomainsInServer, false),
    showSingleMailChangePasswordInCommonSettings: readBool(
      changePassword.ShowSingleMailChangePasswordInCommonSettings,
      false,
    ),
    showSingleMailChangePasswordInSecuritySettings: readBool(
      changePassword.ShowSingleMailChangePasswordInSecuritySettings,
      false,
    ),
  }
}

export function getMailAccountsSettingsTabTitleKey(): string {
  const settings = parseMailAccountsModuleSettings()

  return settings.allowMultiAccounts
    ? 'MAILWEBCLIENT/LABEL_ACCOUNTS_SETTINGS_TAB'
    : 'MAILWEBCLIENT/LABEL_ACCOUNT_SETTINGS_TAB'
}

export function isMailAccountsSettingsTabVisible(): boolean {
  const settings = parseMailSettingsFromBootstrap()

  return settings.allowAddAccounts || hasMailAccount()
}

export function isDefaultMailAccount(account: Pick<MailAccountSettings, 'Email'>): boolean {
  const settings = parseMailAccountsModuleSettings()

  if (!settings.allowDefaultAccountForUser) {
    return false
  }

  return account.Email === getUserPublicId()
}

export function isUnifiedMailboxTabVisible(accountCount: number): boolean {
  const settings = parseMailAccountsModuleSettings()

  if (!settings.allowUnifiedInbox) {
    return false
  }

  return (
    (settings.allowMultiAccounts && settings.allowAddAccounts) || accountCount > 1
  )
}

export function isChangePasswordButtonAllowed(
  accountCount: number,
  account: Pick<MailAccountSettings, 'Extend'>,
): boolean {
  const settings = parseMailAccountsModuleSettings()

  if (
    settings.showSingleMailChangePasswordInCommonSettings ||
    settings.showSingleMailChangePasswordInSecuritySettings
  ) {
    return false
  }

  return account.Extend.AllowChangePasswordOnMailServer === true
}
