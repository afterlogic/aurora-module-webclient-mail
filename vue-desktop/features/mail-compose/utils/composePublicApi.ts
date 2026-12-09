import type { Router } from 'vue-router'

import { saveContactAsTempFile } from '@/commons/queries/saveContactAsTempFile.mutation'
import { useSettingsStore } from '@/commons/store'
import { showError } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'
import { navigateToComposePath } from '@/features/mail/utils/composeNavigation'
import { parseMailAccounts } from '@/features/mail/utils/parseMailAccounts'

import { useComposeRouteObjectStore } from '../stores/composeRouteObject.store'
import type {
  ComposeAttachmentRouteItem,
  ComposeRouteData,
} from '../types/composeRouteData'
import type { StorageFileForCompose } from '../types/storageFileForCompose'
import type { MailAccount } from '@/features/mail/utils/mailAccount'
import { getComposeActiveBridge } from './composeActiveBridge'
import { ReplyType } from '../config/replyTypes'
import { clearComposeLoadedMessageRouteKey } from './composeMessageLoadState'
import type { MailMessageFull } from '@/features/mail/utils/mailMessageFull'
import {
  buildMailComposeAttachmentsHash,
  buildMailComposeDataHash,
  buildMailComposeReplyHash,
  buildMailComposeToHash,
} from './buildComposeLinks'
import { sendStorageFilesToCompose } from './composeFilesSendToMail'

function composeHashToPath(hash: string): string {
  return hash.replace(/^#/, '/')
}

function resolveComposeAccount(accountId?: number): MailAccount | null {
  const settingsStore = useSettingsStore()
  const accounts = parseMailAccounts(settingsStore.get('Mail.Accounts'))

  if (accountId != null) {
    return accounts.find((entry) => entry.AccountID === accountId) ?? null
  }

  return accounts[0] ?? null
}

export async function composeMessageWithData(
  router: Router,
  data: ComposeRouteData,
  accountId?: number,
): Promise<boolean> {
  const account = resolveComposeAccount(accountId)

  if (!account) {
    return false
  }

  const routeObjectStore = useComposeRouteObjectStore()
  routeObjectStore.setPendingData(data)

  const path = composeHashToPath(
    buildMailComposeDataHash(account.AccountID, account.Email),
  )

  return navigateToComposePath(router, path)
}

/**
 * Port of legacy PopupComposeUtils.composeMessageWithEml / LinksUtils.getComposeWithEmlObject.
 */
export async function composeMessageWithEml(
  router: Router,
  message: MailMessageFull,
  accountEmail: string,
): Promise<boolean> {
  const routeObjectStore = useComposeRouteObjectStore()
  routeObjectStore.setPendingEmlMessage(message)
  clearComposeLoadedMessageRouteKey()

  const path = composeHashToPath(
    buildMailComposeReplyHash(
      ReplyType.ForwardAsAttach,
      message.accountId,
      accountEmail,
      message.folder,
      message.longUid,
    ),
  )

  return navigateToComposePath(router, path)
}

export async function composeMessageWithAttachments(
  router: Router,
  files: ComposeAttachmentRouteItem[],
  accountId?: number,
): Promise<boolean> {
  const account = resolveComposeAccount(accountId)

  if (!account) {
    return false
  }

  const routeObjectStore = useComposeRouteObjectStore()
  routeObjectStore.setPendingAttachments(files)

  const path = composeHashToPath(
    buildMailComposeAttachmentsHash(account.AccountID, account.Email),
  )

  return navigateToComposePath(router, path)
}

function buildContactVCardFileName(displayName: string, email: string): string {
  const fullEmail = displayName !== '' ? `${displayName} <${email}>` : email

  return `contact-${fullEmail.replace(/"/g, '').replace(/</g, '').replace(/>/g, '')}.vcf`
}

export async function attachContactVCard(
  router: Router,
  uuid: string,
  options: {
    fileName?: string
    accountId?: number
  } = {},
): Promise<boolean> {
  const fileName = options.fileName ?? `contact-${uuid}.vcf`
  const activeForm = getComposeActiveBridge()?.getForm()

  if (activeForm) {
    await activeForm.uploadContactVCard({
      UUID: uuid,
      FileName: fileName,
    })

    return true
  }

  try {
    const uploadedFile = await saveContactAsTempFile({
      UUID: uuid,
      FileName: fileName,
    })

    return composeMessageWithAttachments(router, [uploadedFile], options.accountId)
  } catch {
    showError(t('CONTACTSWEBCLIENT/ERROR_CONTACT_AS_TEMPFAILE'))
    return false
  }
}

export async function sendContactVCard(
  router: Router,
  uuid: string,
  displayName: string,
  email: string,
  accountId?: number,
): Promise<boolean> {
  return attachContactVCard(router, uuid, {
    fileName: buildContactVCardFileName(displayName, email),
    accountId,
  })
}

export async function composeMessageToAddresses(
  router: Router,
  toAddresses: string,
  accountId?: number,
): Promise<boolean> {
  const account = resolveComposeAccount(accountId)

  if (!account) {
    return false
  }

  const path = composeHashToPath(
    buildMailComposeToHash(account.AccountID, account.Email, toAddresses),
  )

  return navigateToComposePath(router, path)
}

export async function sendStorageFilesToComposeMessage(
  router: Router,
  files: StorageFileForCompose[],
  accountId?: number,
): Promise<boolean> {
  return sendStorageFilesToCompose(router, files, accountId)
}

export interface MailWebclientComposeApi {
  composeMessageWithData: (data: ComposeRouteData) => Promise<boolean>
  composeMessageWithAttachments: (files: ComposeAttachmentRouteItem[]) => Promise<boolean>
  composeMessageToAddresses: (toAddresses: string) => Promise<boolean>
  sendStorageFilesToCompose: (files: StorageFileForCompose[]) => Promise<boolean>
  attachContactVCard: (uuid: string, fileName?: string) => Promise<boolean>
  sendContactVCard: (
    uuid: string,
    displayName: string,
    email: string,
  ) => Promise<boolean>
}

declare global {
  interface Window {
    MailWebclientComposeApi?: MailWebclientComposeApi
  }
}

export function registerMailWebclientComposeApi(router: Router): void {
  window.MailWebclientComposeApi = {
    composeMessageWithData: (data) => composeMessageWithData(router, data),
    composeMessageWithAttachments: (files) => composeMessageWithAttachments(router, files),
    composeMessageToAddresses: (toAddresses) => composeMessageToAddresses(router, toAddresses),
    sendStorageFilesToCompose: (files) => sendStorageFilesToComposeMessage(router, files),
    attachContactVCard: (uuid, fileName) => attachContactVCard(router, uuid, { fileName }),
    sendContactVCard: (uuid, displayName, email) =>
      sendContactVCard(router, uuid, displayName, email),
  }
}

