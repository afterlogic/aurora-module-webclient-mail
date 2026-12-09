import type { MailAccount } from './mailAccount'

export function formatAccountLabel(account: MailAccount, userLoginPartOnly: boolean): string {
  if (!userLoginPartOnly) {
    return account.Email
  }

  const atIndex = account.Email.indexOf('@')

  return atIndex >= 0 ? account.Email.slice(0, atIndex) : account.Email
}
