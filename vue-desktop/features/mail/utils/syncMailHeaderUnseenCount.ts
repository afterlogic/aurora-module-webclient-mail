import { t } from '@/commons/i18n/i18n'
import { useAppHeaderStore } from '@/commons/store/appHeader.store'

import type { MailFolderCountsPayload } from '@/features/auto-refresh/types/mailNotifications'
import { useMailCurrentAccountId } from '../composables/useMailCurrentAccountId'

/** Legacy Mail HeaderItemView.inactiveTitle. */
export function buildMailInactiveTitle(count: number): string {
  if (count < 1) {
    return ''
  }

  const inactiveTitle = t(
    'MAILWEBCLIENT/HEADING_UNREAD_MESSAGES_BROWSER_TAB_PLURAL',
    { COUNT: String(count) },
    undefined,
    count,
  )

  const { currentAccount } = useMailCurrentAccountId()
  const email = currentAccount.value?.Email ?? ''

  return email !== '' ? `${inactiveTitle} - ${email}` : inactiveTitle
}

function readUnseenFromCountTuple(counts: unknown): number | null {
  if (!Array.isArray(counts) || counts.length < 2) {
    return null
  }

  return Math.max(0, Number(counts[1]) || 0)
}

/** Legacy inbox full name is usually `INBOX`; some servers use different casing. */
export function readInboxUnseenFromCountsMap(
  counts: Record<string, number[]> | undefined,
): number | null {
  if (!counts) {
    return null
  }

  const direct = readUnseenFromCountTuple(counts.INBOX)

  if (direct != null) {
    return direct
  }

  for (const [folderName, folderCounts] of Object.entries(counts)) {
    if (folderName.toUpperCase() === 'INBOX') {
      return readUnseenFromCountTuple(folderCounts)
    }
  }

  return null
}

export function extractInboxUnseenFromFolderCountsPayload(data: unknown): number | null {
  if (!data || typeof data !== 'object') {
    return null
  }

  const payload = data as {
    Counts?: Record<string, number[]>
    Accounts?: Array<{ Counts?: Record<string, number[]> }>
  }

  const direct = readInboxUnseenFromCountsMap(payload.Counts)

  if (direct != null) {
    return direct
  }

  if (!payload.Accounts) {
    return null
  }

  let maxUnseen: number | null = null

  for (const account of payload.Accounts) {
    const accountUnseen = readInboxUnseenFromCountsMap(account.Counts)

    if (accountUnseen != null) {
      maxUnseen = maxUnseen == null ? accountUnseen : Math.max(maxUnseen, accountUnseen)
    }
  }

  return maxUnseen
}

export function extractUnifiedUnseenFromFolderCountsPayload(data: unknown): number | null {
  if (!data || typeof data !== 'object') {
    return null
  }

  return readUnseenFromCountTuple((data as { Unified?: number[] }).Unified)
}

export function resolveMailUnseenCountFromFolderCounts(
  payload: MailFolderCountsPayload,
  unifiedInboxSelected: boolean,
): number {
  if (unifiedInboxSelected) {
    return extractUnifiedUnseenFromFolderCountsPayload(payload) ?? 0
  }

  return extractInboxUnseenFromFolderCountsPayload(payload) ?? 0
}

export function syncMailHeaderUnseenCount(count: number): void {
  const headerStore = useAppHeaderStore()
  const normalizedCount = Math.max(0, count)

  if (!headerStore.items.mail) {
    // Header registration can race with the first unseen fetch on cold start.
    headerStore.registerItem({
      moduleId: 'mail',
      type: 'link',
      linkTextKey: 'MAILWEBCLIENT/ACTION_SHOW_MAIL',
      unseenCount: normalizedCount,
      allowChangeTitle: true,
      getInactiveTitle: () =>
        buildMailInactiveTitle(headerStore.items.mail?.unseenCount ?? normalizedCount),
    })
  }

  if (!headerStore.items.mail) {
    return
  }

  headerStore.updateItem('mail', {
    unseenCount: normalizedCount,
  })
}

export function syncMailHeaderUnseenCountFromFolderCounts(
  payload: MailFolderCountsPayload,
  unifiedInboxSelected: boolean,
): void {
  syncMailHeaderUnseenCount(
    resolveMailUnseenCountFromFolderCounts(payload, unifiedInboxSelected),
  )
}
