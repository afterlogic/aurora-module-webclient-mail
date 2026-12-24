import { getRawSetting } from '@/commons/utils/settings'
import { getAccountHash } from '@/features/mail/utils/accountHash'
import { parseMailAccounts } from '@/features/mail/utils/parseMailAccounts'

export function resolveMailAccountHash(accountId?: number): string | null {
  const mailSection = getRawSetting('Mail')
  const accountsRaw =
    mailSection && typeof mailSection === 'object' && !Array.isArray(mailSection)
      ? (mailSection as Record<string, unknown>).Accounts
      : getRawSetting('Mail.Accounts')

  const accounts = parseMailAccounts(accountsRaw)

  if (accounts.length === 0) {
    return null
  }

  const account =
    accountId != null
      ? accounts.find((entry) => entry.AccountID === accountId) ?? accounts[0]!
      : accounts[0]!

  return getAccountHash(account.AccountID, account.Email)
}
