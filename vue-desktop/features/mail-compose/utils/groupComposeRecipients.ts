import type { ComposeRecipient } from '../types/recipient'

export interface ComposeRecipientGroup {
  simple: string[]
  encrypt: string[]
  sign: string[]
  signEncrypt: string[]
  encryptContactUuids: string[]
  signEncryptContactUuids: string[]
  simpleCount: number
  encryptCount: number
  signCount: number
  signEncryptCount: number
  groupCount: number
}

function getRecipientGroup(
  recipient: ComposeRecipient,
): 'simple' | 'encrypt' | 'sign' | 'signEncrypt' {
  if (recipient.hasKey) {
    if (recipient.encryptMessage) {
      return recipient.signMessage ? 'signEncrypt' : 'encrypt'
    }

    if (recipient.signMessage) {
      return 'sign'
    }
  }

  return 'simple'
}

export function collectComposeRecipientEmails(recipients: ComposeRecipient[]): string[] {
  return recipients.map((recipient) => recipient.email).filter((email) => email.trim() !== '')
}

export function groupComposeRecipients(recipients: ComposeRecipient[]): ComposeRecipientGroup {
  const groups: ComposeRecipientGroup = {
    simple: [],
    encrypt: [],
    sign: [],
    signEncrypt: [],
    encryptContactUuids: [],
    signEncryptContactUuids: [],
    simpleCount: 0,
    encryptCount: 0,
    signCount: 0,
    signEncryptCount: 0,
    groupCount: 0,
  }

  for (const recipient of recipients) {
    const email = recipient.email.trim()

    if (email === '') {
      continue
    }

    const bucket = getRecipientGroup(recipient)

    groups[bucket].push(email)

    if (bucket === 'encrypt' && recipient.contactUuid) {
      groups.encryptContactUuids.push(recipient.contactUuid)
    }

    if (bucket === 'signEncrypt' && recipient.contactUuid) {
      groups.signEncryptContactUuids.push(recipient.contactUuid)
    }
  }

  groups.simpleCount = groups.simple.length
  groups.encryptCount = groups.encrypt.length
  groups.signCount = groups.sign.length
  groups.signEncryptCount = groups.signEncrypt.length

  let groupCount = 0

  if (groups.simpleCount > 0) {
    groupCount += 1
  }

  if (groups.encryptCount > 0) {
    groupCount += 1
  }

  if (groups.signCount > 0) {
    groupCount += 1
  }

  if (groups.signEncryptCount > 0) {
    groupCount += 1
  }

  groups.groupCount = groupCount

  return groups
}

export function getMixedRecipientConfirmKey(groups: ComposeRecipientGroup): string | null {
  if (groups.simpleCount > 0) {
    if (groups.encryptCount > 0 || groups.signEncryptCount > 0) {
      return 'MAILWEBCLIENT/CONFIRM_ENCRYPT_NOT_ALL_RECIPIENTS'
    }

    if (groups.signCount > 0) {
      return 'MAILWEBCLIENT/CONFIRM_SIGN_NOT_ALL_RECIPIENTS'
    }
  } else {
    if (groups.signCount > 0 && (groups.encryptCount > 0 || groups.signEncryptCount > 0)) {
      return 'MAILWEBCLIENT/CONFIRM_ENCRYPT_NOT_ALL_RECIPIENTS'
    }

    if (groups.signCount === 0 && groups.encryptCount > 0 && groups.signEncryptCount > 0) {
      return 'MAILWEBCLIENT/CONFIRM_SIGN_NOT_ALL_RECIPIENTS'
    }
  }

  return null
}
