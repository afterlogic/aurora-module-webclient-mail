import { UNIFIED_INBOX_FULL_NAME } from '../config/folderTypes'
import { getMailAccountsFromBootstrap } from './updateMailAccountsBootstrap'

export interface UnifiedMailboxLabelInfo {
  showUnifiedMailboxLabel: boolean
  unifiedMailboxLabelText: string
  unifiedMailboxLabelColor: string
}

export function isUnifiedInboxFolder(folder: string): boolean {
  return folder === UNIFIED_INBOX_FULL_NAME
}

export function getMailAccountEmailById(accountId: number): string {
  const account = getMailAccountsFromBootstrap().find((entry) => entry.AccountID === accountId)

  return account?.Email ?? ''
}

export function getUnifiedMailboxLabelsByAccountId(
  allowUnifiedInbox: boolean,
): Record<number, UnifiedMailboxLabelInfo> {
  if (!allowUnifiedInbox) {
    return {}
  }

  const labels: Record<number, UnifiedMailboxLabelInfo> = {}

  for (const account of getMailAccountsFromBootstrap()) {
    if (!account.IncludeInUnifiedMailbox) {
      continue
    }

    labels[account.AccountID] = {
      showUnifiedMailboxLabel: account.ShowUnifiedMailboxLabel,
      unifiedMailboxLabelText: account.UnifiedMailboxLabelText || account.Email,
      unifiedMailboxLabelColor: account.UnifiedMailboxLabelColor,
    }
  }

  return labels
}
