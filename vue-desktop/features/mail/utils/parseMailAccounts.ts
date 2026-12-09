import type { MailAccount } from './mailAccount'
import { readBool } from './parseMailAccountSettings'

function parseMailAccount(raw: unknown): MailAccount | null {
  if (!raw || typeof raw !== 'object') {
    return null
  }

  const record = raw as Record<string, unknown>
  const accountId =
    typeof record.AccountID === 'number' ? record.AccountID : Number(record.AccountID)
  const email = typeof record.Email === 'string' ? record.Email : ''

  if (!Number.isFinite(accountId) || accountId <= 0 || email === '') {
    return null
  }

  let signature = typeof record.Signature === 'string' ? record.Signature : ''

  if (signature !== '' && signature.indexOf('<') !== 0) {
    signature = `<div>${signature}</div>`
  }

  return {
    AccountID: accountId,
    Email: email,
    FriendlyName: typeof record.FriendlyName === 'string' ? record.FriendlyName : '',
    IncomingLogin: typeof record.IncomingLogin === 'string' ? record.IncomingLogin : '',
    IncludeInUnifiedMailbox: record.IncludeInUnifiedMailbox === true,
    AllowManageFolders: record.AllowManageFolders !== false,
    UseThreading: record.UseThreading === true,
    Signature: signature,
    UseSignature: readBool(record.UseSignature, false),
    AllowUseIdentities: record.AllowUseIdentities !== false,
    SaveRepliesToCurrFolder: record.SaveRepliesToCurrFolder === true,
    EnableAllowBlockLists: readBool(record.EnableAllowBlockLists, false),
  }
}

export function parseMailAccounts(raw: unknown): MailAccount[] {
  if (!Array.isArray(raw)) {
    return []
  }

  return raw
    .map((entry) => parseMailAccount(entry))
    .filter((account): account is MailAccount => account != null)
}
