import type { MailAccountSettings } from '../types/mailAccountSettings'

export function isMailAccountThreadingAvailable(account: MailAccountSettings): boolean {
  return account.UseThreading === true && account.Server.EnableThreading === true
}

/**
 * Unified inbox asks the server for threads once for the whole list.
 * The server still applies threading per account, so the flag must be on
 * when any included mailbox has threading enabled.
 */
export function getUnifiedInboxThreadingAccountIds(accounts: MailAccountSettings[]): Set<number> {
  const accountIds = new Set<number>()

  for (const account of accounts) {
    if (account.IncludeInUnifiedMailbox && isMailAccountThreadingAvailable(account)) {
      accountIds.add(account.AccountID)
    }
  }

  return accountIds
}
