import { t } from '@/commons/i18n/i18n'
import { buildMailboxHash } from '@/features/mail/utils/mailFolderLinks'
import { buildMessageLongUid } from '@/features/mail/utils/mailMessageLinks'

import type { MailFolderCountsPayload, MailNewMessageInfo } from '../types/mailNotifications'
import { refreshMailUnseenCount } from '@/features/mail/composables/useMailUnseenCount'
import { desktopNotify } from '@/features/auto-refresh/utils/desktopNotify'
import { hasActiveMailMessagesListQueries } from './mailQueryState'
import { isTabFocused } from '@/features/auto-refresh/utils/isTabFocused'
import { readAutoRefreshRuntimeSettings } from './readAutoRefreshRuntimeSettings'
import { resolveMailAccountHash } from './resolveMailAccountHash'

const NOTIFICATION_DEBOUNCE_MS = 2000
const NOTIFICATION_TIMEOUT_MS = 5000

let lastNotificationAt = 0
let unseenSnapshotInitialized = false
let lastInboxUnseenCount = 0
let lastUnifiedUnseenCount = 0

function canShowDesktopNotification(): boolean {
  const { allowDesktopNotifications } = readAutoRefreshRuntimeSettings()

  if (!allowDesktopNotifications) {
    return false
  }

  if (typeof window.Notification === 'undefined') {
    return false
  }

  if (isTabFocused()) {
    return false
  }

  return window.Notification.permission !== 'denied'
}

function markNotificationShown(): void {
  lastNotificationAt = Date.now()
}

function shouldDebounceNotification(): boolean {
  return Date.now() - lastNotificationAt < NOTIFICATION_DEBOUNCE_MS
}

function formatFromAddresses(
  from: Array<{ DisplayName?: string; Email?: string }> | undefined,
): string {
  if (!Array.isArray(from) || from.length === 0) {
    return ''
  }

  return from
    .map((entry) => {
      const displayName = entry.DisplayName?.trim() ?? ''
      const email = entry.Email?.trim() ?? ''

      return displayName !== '' ? displayName : email
    })
    .filter((value) => value !== '')
    .join(', ')
}

function navigateToMailbox(
  accountHash: string,
  folderFullName: string,
  uid: string,
  accountId?: number,
): void {
  window.focus()

  const routeUid =
    accountId != null ? buildMessageLongUid(accountId, folderFullName, uid) : uid

  window.location.hash = buildMailboxHash(accountHash, folderFullName, {
    page: 1,
    uid: routeUid,
  })
}

function showNewMessagesNotification(
  count: number,
  body?: string,
  navigate?: () => void,
  options: { bypassDebounce?: boolean } = {},
): void {
  if (!canShowDesktopNotification()) {
    return
  }

  if (!options.bypassDebounce && shouldDebounceNotification()) {
    return
  }

  markNotificationShown()

  desktopNotify({
    action: 'show',
    title: t('MAILWEBCLIENT/INFO_NEW_MESSAGES_PLURAL', { COUNT: String(count) }, undefined, count),
    body,
    timeout: NOTIFICATION_TIMEOUT_MS,
    callback: () => {
      navigate?.()
    },
  })
}

function extractInboxUnseenFromCounts(payload: MailFolderCountsPayload): number {
  const inboxCounts = payload.Counts?.INBOX

  if (Array.isArray(inboxCounts) && inboxCounts.length > 1) {
    return Math.max(0, Number(inboxCounts[1]) || 0)
  }

  return 0
}

function extractUnifiedUnseen(payload: MailFolderCountsPayload): number {
  if (Array.isArray(payload.Unified) && payload.Unified.length > 1) {
    return Math.max(0, Number(payload.Unified[1]) || 0)
  }

  return 0
}

function extractMaxInboxUnseenFromAccounts(payload: MailFolderCountsPayload): number {
  if (!payload.Accounts) {
    return 0
  }

  let maxUnseen = 0

  for (const account of payload.Accounts) {
    const inboxCounts = account.Counts?.INBOX

    if (Array.isArray(inboxCounts) && inboxCounts.length > 1) {
      maxUnseen = Math.max(maxUnseen, Number(inboxCounts[1]) || 0)
    }
  }

  return maxUnseen
}

function updateUnseenSnapshot(inboxUnseen: number, unifiedUnseen: number): void {
  lastInboxUnseenCount = inboxUnseen
  lastUnifiedUnseenCount = unifiedUnseen
  unseenSnapshotInitialized = true
}

export function handleMailFolderCountsNotification(payload: unknown): void {
  if (!payload || typeof payload !== 'object') {
    return
  }

  const data = payload as MailFolderCountsPayload
  const inboxUnseen = Math.max(
    extractInboxUnseenFromCounts(data),
    extractMaxInboxUnseenFromAccounts(data),
  )
  const unifiedUnseen = extractUnifiedUnseen(data)
  const currentUnseen = Math.max(inboxUnseen, unifiedUnseen)

  // Header badge is driven by useMailUnseenCount's useQuery subscription.
  // This handler only tracks deltas for desktop notifications.

  if (!unseenSnapshotInitialized) {
    updateUnseenSnapshot(inboxUnseen, unifiedUnseen)
    return
  }

  const previousUnseen = Math.max(lastInboxUnseenCount, lastUnifiedUnseenCount)
  const delta = currentUnseen - previousUnseen

  updateUnseenSnapshot(inboxUnseen, unifiedUnseen)

  if (delta <= 0) {
    return
  }

  if (hasActiveMailMessagesListQueries()) {
    return
  }

  showNewMessagesNotification(delta)
}

export function handleMailNewMessagesNotification(payload: unknown): void {
  if (!payload || typeof payload !== 'object') {
    return
  }

  const data = payload as { New?: unknown[] }
  const rawNew = data.New

  if (!Array.isArray(rawNew) || rawNew.length === 0) {
    return
  }

  const messages: MailNewMessageInfo[] = rawNew
    .map((entry): MailNewMessageInfo | null => {
      if (!entry || typeof entry !== 'object') {
        return null
      }

      const record = entry as Record<string, unknown>
      const uid = record.Uid != null ? String(record.Uid) : ''
      const folder = typeof record.Folder === 'string' ? record.Folder : 'INBOX'

      if (uid === '') {
        return null
      }

      return {
        uid,
        accountId: typeof record.AccountId === 'number' ? record.AccountId : undefined,
        folder,
        subject: typeof record.Subject === 'string' ? record.Subject : '',
        from: formatFromAddresses(record.From as Array<{ DisplayName?: string; Email?: string }>),
      }
    })
    .filter((entry): entry is MailNewMessageInfo => entry != null)

  if (messages.length === 0) {
    return
  }

  const firstMessage = messages[0]!

  let body: string | undefined

  if (messages.length === 1) {
    const bodyLines: string[] = []

    if (firstMessage.subject.trim() !== '') {
      bodyLines.push(`${t('MAILWEBCLIENT/LABEL_SUBJECT')}: ${firstMessage.subject}`)
    }

    if (firstMessage.from.trim() !== '') {
      bodyLines.push(`${t('MAILWEBCLIENT/LABEL_FROM')}: ${firstMessage.from}`)
    }

    if (bodyLines.length > 0) {
      body = bodyLines.join('\r\n')
    }
  }

  const accountHash = resolveMailAccountHash(firstMessage.accountId)

  showNewMessagesNotification(
    messages.length,
    body,
    accountHash
      ? () => {
          navigateToMailbox(
            accountHash,
            firstMessage.folder,
            firstMessage.uid,
            firstMessage.accountId,
          )
        }
      : undefined,
    { bypassDebounce: true },
  )

  refreshMailUnseenCount()
}

export function resetMailNotificationSnapshots(): void {
  unseenSnapshotInitialized = false
  lastInboxUnseenCount = 0
  lastUnifiedUnseenCount = 0
  lastNotificationAt = 0
}
