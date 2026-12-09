import { getRawSetting } from '@/commons/utils/settings'

import { LayoutMode, type LayoutModeValue, parseLayoutMode } from '../config/layoutMode'
import {
  StarredMessagesSource,
  type StarredMessagesSourceValue,
  parseStarredMessagesSource,
} from '../config/starredMessagesSource'

export interface MailSettings {
  allowAddAccounts: boolean
  allowChangeLayout: boolean
  allowChangeStarredMessagesSource: boolean
  allowShowMessagesCountInFolderList: boolean
  allowAppRegisterMailto: boolean
  allowChangeInputDirection: boolean
  isRtl: boolean
  mailsPerPage: number
  starredMessagesSource: StarredMessagesSourceValue
  allowAutosaveInDrafts: boolean
  showMessagesCountInFolderList: boolean
  layoutMode: LayoutModeValue
  layoutByDefault: LayoutModeValue
}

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

function readPositiveInt(value: unknown, defaultValue: number): number {
  const parsed = typeof value === 'number' ? value : Number(value)

  if (!Number.isFinite(parsed) || parsed <= 0) {
    return defaultValue
  }

  return Math.trunc(parsed)
}

export function hasMailAccount(): boolean {
  const rawAccounts = getRawSetting('Mail.Accounts')

  return Array.isArray(rawAccounts) && rawAccounts.length > 0
}

export function parseMailSettings(
  rawMail: unknown,
  rawMailWebclient: unknown,
  rawCoreWebclient: unknown,
): MailSettings {
  const mail = readSection(rawMail)
  const mailWebclient = readSection(rawMailWebclient)
  const coreWebclient = readSection(rawCoreWebclient)

  const layoutByDefault = parseLayoutMode(mailWebclient.LayoutByDefault, LayoutMode.Vertical)

  return {
    allowAddAccounts: readBool(mail.AllowAddAccounts, false),
    allowChangeLayout: readBool(mailWebclient.AllowChangeLayout, false),
    allowChangeStarredMessagesSource: readBool(
      mailWebclient.AllowChangeStarredMessagesSource,
      false,
    ),
    allowShowMessagesCountInFolderList: readBool(
      mailWebclient.AllowShowMessagesCountInFolderList,
      false,
    ),
    allowAppRegisterMailto: readBool(mailWebclient.AllowAppRegisterMailto, false),
    allowChangeInputDirection: readBool(mailWebclient.AllowChangeInputDirection, true),
    isRtl: readBool(coreWebclient.IsRTL, false),
    mailsPerPage: readPositiveInt(mailWebclient.MailsPerPage, 20),
    starredMessagesSource: parseStarredMessagesSource(
      mailWebclient.StarredMessagesSource,
      StarredMessagesSource.InboxOnly,
    ),
    allowAutosaveInDrafts: readBool(mail.AllowAutosaveInDrafts, true),
    showMessagesCountInFolderList: readBool(mailWebclient.ShowMessagesCountInFolderList, false),
    layoutMode: parseLayoutMode(mailWebclient.LayoutMode, layoutByDefault),
    layoutByDefault,
  }
}

export function parseMailSettingsFromBootstrap(): MailSettings {
  return parseMailSettings(
    getRawSetting('Mail'),
    getRawSetting('MailWebclient'),
    getRawSetting('CoreWebclient'),
  )
}

export function isMailSettingsTabVisible(): boolean {
  const settings = parseMailSettingsFromBootstrap()

  return settings.allowAddAccounts || hasMailAccount()
}
