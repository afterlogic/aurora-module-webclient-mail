import { parseMessageLongUid } from './mailMessageLinks'

/**
 * Backend uid formats (modules/Mail/Module.php):
 *
 * Comma-separated string of short uids:
 * - SetMessagesSeen, SetMessageFlagged, MoveMessages, DeleteMessages
 *
 * Array of short uids:
 * - GetMessagesByUids, GetMessagesFlags, GetMessagesBodies
 */

export function toShortMessageUid(uid: string): string {
  if (uid.includes(':')) {
    return parseMessageLongUid(uid).uid
  }

  return uid
}

export function toShortMessageUids(uids: string[]): string[] {
  return uids.map(toShortMessageUid).filter((uid) => uid !== '')
}

export function formatMessageUidsForStringParam(uids: string[]): string {
  return toShortMessageUids(uids).join(',')
}

export function formatMessageUidsForArrayParam(uids: string[]): string[] {
  return toShortMessageUids(uids)
}

export interface MailMessagesByUidsApiParams {
  AccountID: number
  Folder: string
  Uids: string[]
}

export function buildGetMessagesByUidsApiParams(
  params: MailMessagesByUidsApiParams,
): MailMessagesByUidsApiParams {
  return {
    AccountID: params.AccountID,
    Folder: params.Folder,
    Uids: formatMessageUidsForArrayParam(params.Uids),
  }
}
