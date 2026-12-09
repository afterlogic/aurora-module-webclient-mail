import { ref } from 'vue'

import { getAppDataRevision } from '@/commons/utils/appDataRevision'
import { getRawSetting } from '@/commons/utils/settings'
import { patchAppDataSection } from '@/commons/utils/storages/storages'

import {
  parseMailAccountSettings,
  parseMailAccountSettingsList,
} from './parseMailAccountSettings'
import type { MailAccountSettings } from '../types/mailAccountSettings'

const mailAccountsRevision = ref(0)

export function notifyMailAccountsBootstrapChanged(): void {
  mailAccountsRevision.value += 1
}

export function getMailAccountsBootstrapRevision(): typeof mailAccountsRevision {
  return mailAccountsRevision
}

export function getMailAccountsFromBootstrap(): MailAccountSettings[] {
  mailAccountsRevision.value
  getAppDataRevision().value

  return parseMailAccountSettingsList(getRawSetting('Mail.Accounts'))
}

export function updateMailAccountsInBootstrap(accounts: unknown[]): void {
  patchAppDataSection('Mail', { Accounts: accounts })
  notifyMailAccountsBootstrapChanged()
}

export function patchMailAccountInBootstrap(
  accountId: number,
  patch: Record<string, unknown>,
): void {
  const rawAccounts = getRawSetting('Mail.Accounts')

  if (!Array.isArray(rawAccounts)) {
    return
  }

  const updatedAccounts = rawAccounts.map((entry) => {
    if (!entry || typeof entry !== 'object') {
      return entry
    }

    const record = entry as Record<string, unknown>
    const id = typeof record.AccountID === 'number' ? record.AccountID : Number(record.AccountID)

    if (id !== accountId) {
      return entry
    }

    return { ...record, ...patch }
  })

  updateMailAccountsInBootstrap(updatedAccounts)
}

export function addMailAccountToBootstrap(rawAccount: unknown): MailAccountSettings | null {
  const account = parseMailAccountSettings(rawAccount)

  if (!account) {
    return null
  }

  const rawAccounts = getRawSetting('Mail.Accounts')
  const accounts = Array.isArray(rawAccounts) ? [...rawAccounts] : []

  accounts.push(rawAccount)
  updateMailAccountsInBootstrap(accounts)

  return account
}

export function removeMailAccountFromBootstrap(accountId: number): void {
  const rawAccounts = getRawSetting('Mail.Accounts')

  if (!Array.isArray(rawAccounts)) {
    return
  }

  const updatedAccounts = rawAccounts.filter((entry) => {
    if (!entry || typeof entry !== 'object') {
      return true
    }

    const record = entry as Record<string, unknown>
    const id = typeof record.AccountID === 'number' ? record.AccountID : Number(record.AccountID)

    return id !== accountId
  })

  updateMailAccountsInBootstrap(updatedAccounts)
}

export function replaceMailAccountInBootstrap(rawAccount: unknown): MailAccountSettings | null {
  const account = parseMailAccountSettings(rawAccount)

  if (!account) {
    return null
  }

  const rawAccounts = getRawSetting('Mail.Accounts')

  if (!Array.isArray(rawAccounts)) {
    return account
  }

  const updatedAccounts = rawAccounts.map((entry) => {
    if (!entry || typeof entry !== 'object') {
      return entry
    }

    const record = entry as Record<string, unknown>
    const id = typeof record.AccountID === 'number' ? record.AccountID : Number(record.AccountID)

    return id === account.AccountID ? rawAccount : entry
  })

  updateMailAccountsInBootstrap(updatedAccounts)

  return account
}
