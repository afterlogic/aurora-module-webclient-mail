import { parseMessageLongUid } from '@/features/mail/utils/mailMessageLinks'

/**
 * Port of legacy MailCache.getMessageActualIdentifiers from modules/MailWebclient/js/Cache.js
 */
export function resolveMessageIdentifiers(
  accountId: number,
  folder: string,
  uid: string,
): {
  accountId: number
  folder: string
  uid: string
} {
  const parsed = parseMessageLongUid(uid)

  if (parsed.accountId > 0 && parsed.folder !== '') {
    return {
      accountId: parsed.accountId,
      folder: parsed.folder,
      uid: parsed.uid,
    }
  }

  return {
    accountId,
    folder,
    uid,
  }
}
