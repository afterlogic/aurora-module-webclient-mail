import { getFullEmail } from '@/commons/utils/addressUtils'
import { readBool } from '@/features/mail/utils/parseMailAccountSettings'

import type { ComposeSenderOption } from '../types/sender'

function parseSignature(raw: unknown): string {
  if (typeof raw !== 'string' || raw === '') {
    return ''
  }

  if (raw.indexOf('<') === 0) {
    return raw
  }

  return `<div>${raw}</div>`
}

function parseIdentityRecord(raw: unknown): ComposeSenderOption | null {
  if (!raw || typeof raw !== 'object') {
    return null
  }

  const record = raw as Record<string, unknown>
  const accountId =
    typeof record.IdAccount === 'number' ? record.IdAccount : Number(record.IdAccount)
  const entityId =
    typeof record.EntityId === 'number' ? record.EntityId : Number(record.EntityId)
  const email = typeof record.Email === 'string' ? record.Email : ''
  const friendlyName = typeof record.FriendlyName === 'string' ? record.FriendlyName : ''

  if (!Number.isFinite(accountId) || !Number.isFinite(entityId) || email === '') {
    return null
  }

  return {
    id: String(entityId),
    fullEmail: getFullEmail(friendlyName, email),
    kind: 'identity',
    entityId,
    accountId,
    email,
    friendlyName,
    signature: parseSignature(record.Signature),
    useSignature: readBool(record.UseSignature, false),
    isDefault: record.Default === true,
  }
}

function parseFetcherRecord(raw: unknown): ComposeSenderOption | null {
  if (!raw || typeof raw !== 'object') {
    return null
  }

  const record = raw as Record<string, unknown>
  const accountId =
    typeof record.IdAccount === 'number' ? record.IdAccount : Number(record.IdAccount)
  const entityId =
    typeof record.EntityId === 'number' ? record.EntityId : Number(record.EntityId)
  const email = typeof record.Email === 'string' ? record.Email : ''
  const friendlyName = typeof record.Name === 'string' ? record.Name : ''

  if (
    !Number.isFinite(accountId) ||
    !Number.isFinite(entityId) ||
    email === '' ||
    record.IsEnabled !== true ||
    record.IsOutgoingEnabled !== true
  ) {
    return null
  }

  return {
    id: `fetcher${entityId}`,
    fullEmail: getFullEmail(friendlyName, email),
    kind: 'fetcher',
    entityId,
    accountId,
    email,
    friendlyName,
    signature: parseSignature(record.Signature),
    useSignature: readBool(record.UseSignature, false),
    isDefault: false,
  }
}

function parseAliasRecord(raw: unknown): ComposeSenderOption | null {
  if (!raw || typeof raw !== 'object') {
    return null
  }

  const record = raw as Record<string, unknown>
  const accountId =
    typeof record.IdAccount === 'number' ? record.IdAccount : Number(record.IdAccount)
  const entityId =
    typeof record.EntityId === 'number' ? record.EntityId : Number(record.EntityId)
  const email = typeof record.Email === 'string' ? record.Email : ''
  const friendlyName = typeof record.FriendlyName === 'string' ? record.FriendlyName : ''

  if (!Number.isFinite(accountId) || !Number.isFinite(entityId) || email === '') {
    return null
  }

  return {
    id: `alias${entityId}`,
    fullEmail: getFullEmail(friendlyName, email),
    kind: 'alias',
    entityId,
    accountId,
    email,
    friendlyName,
    signature: parseSignature(record.Signature),
    useSignature: readBool(record.UseSignature, false),
    isDefault: false,
  }
}

export function parseComposeIdentities(raw: unknown, accountId: number): ComposeSenderOption[] {
  if (!Array.isArray(raw)) {
    return []
  }

  return raw
    .map((entry) => parseIdentityRecord(entry))
    .filter(
      (entry): entry is ComposeSenderOption => entry != null && entry.accountId === accountId,
    )
}

export function parseComposeFetchers(raw: unknown, accountId: number): ComposeSenderOption[] {
  if (!Array.isArray(raw)) {
    return []
  }

  return raw
    .map((entry) => parseFetcherRecord(entry))
    .filter(
      (entry): entry is ComposeSenderOption => entry != null && entry.accountId === accountId,
    )
}

export function parseComposeAliases(raw: unknown, accountId: number): ComposeSenderOption[] {
  if (!raw || typeof raw !== 'object') {
    return []
  }

  const aliases = (raw as Record<string, unknown>).ObjAliases

  if (!Array.isArray(aliases)) {
    return []
  }

  return aliases
    .map((entry) => parseAliasRecord(entry))
    .filter(
      (entry): entry is ComposeSenderOption => entry != null && entry.accountId === accountId,
    )
}

export function buildDefaultAccountSender(account: {
  AccountID: number
  Email: string
  FriendlyName: string
  Signature: string
  UseSignature: boolean
}): ComposeSenderOption {
  return {
    id: '0',
    fullEmail: getFullEmail(account.FriendlyName, account.Email),
    kind: 'identity',
    entityId: 0,
    accountId: account.AccountID,
    email: account.Email,
    friendlyName: account.FriendlyName,
    signature: parseSignature(account.Signature),
    useSignature: account.UseSignature,
    isDefault: true,
  }
}

export function mergeAccountSenders(
  account: {
    AccountID: number
    Email: string
    FriendlyName: string
    Signature: string
    UseSignature: boolean
    AllowUseIdentities: boolean
  },
  identities: ComposeSenderOption[],
  fetchers: ComposeSenderOption[],
  aliases: ComposeSenderOption[],
): ComposeSenderOption[] {
  const senders: ComposeSenderOption[] = []
  const defaultAccountSender = buildDefaultAccountSender(account)
  const accountIdentities = account.AllowUseIdentities ? identities : []

  if (accountIdentities.length > 0) {
    const hasDefaultIdentity = accountIdentities.some((identity) => identity.isDefault)
    defaultAccountSender.isDefault = !hasDefaultIdentity
    senders.push(defaultAccountSender, ...accountIdentities)
  } else {
    senders.push(defaultAccountSender)
  }

  senders.push(...fetchers, ...aliases)

  return senders
}
