import { getAccountHash } from '@/features/mail/utils/accountHash'

import { getMailComposeHash } from '../config/hashModuleNames'
import { ComposeRouteType, ReplyType } from '../config/replyTypes'

function buildComposeHashSegments(...segments: string[]): string {
  const filtered = segments.filter((segment) => segment.length > 0)

  if (filtered.length === 0) {
    return getMailComposeHash()
  }

  return `${getMailComposeHash()}/${filtered.join('/')}`
}

/**
 * Port of legacy LinksUtils.getCompose
 */
export function buildMailComposeHash(accountId: number, accountEmail: string): string {
  const accountHash = getAccountHash(accountId, accountEmail)

  return buildComposeHashSegments(accountHash)
}

/**
 * Port of legacy LinksUtils.getComposeWithToField
 */
export function buildMailComposeToHash(
  accountId: number,
  accountEmail: string,
  to: string,
): string {
  const accountHash = getAccountHash(accountId, accountEmail)

  return buildComposeHashSegments(accountHash, ComposeRouteType.To, encodeURIComponent(to))
}

/**
 * Port of legacy LinksUtils.getComposeFromMessage
 */
export function buildMailComposeFromMessageHash(
  routeType: string,
  accountId: number,
  accountEmail: string,
  folder: string,
  uid: string,
): string {
  const accountHash = getAccountHash(accountId, accountEmail)
  const encodedFolder = encodeURIComponent(folder)

  return buildComposeHashSegments(accountHash, routeType, encodedFolder, uid)
}

export function buildMailComposeDraftHash(
  accountId: number,
  accountEmail: string,
  folder: string,
  uid: string,
): string {
  return buildMailComposeFromMessageHash(
    ComposeRouteType.Drafts,
    accountId,
    accountEmail,
    folder,
    uid,
  )
}

export function buildMailComposeReplyHash(
  replyType: (typeof ReplyType)[keyof typeof ReplyType],
  accountId: number,
  accountEmail: string,
  folder: string,
  uid: string,
): string {
  return buildMailComposeFromMessageHash(replyType, accountId, accountEmail, folder, uid)
}

/**
 * Port of legacy LinksUtils.getComposeWithData (object passed via compose route store).
 */
export function buildMailComposeDataHash(accountId: number, accountEmail: string): string {
  const accountHash = getAccountHash(accountId, accountEmail)

  return buildComposeHashSegments(accountHash, ComposeRouteType.Data)
}

/**
 * Port of legacy LinksUtils.getComposeWithObject('attachments', ...).
 */
export function buildMailComposeAttachmentsHash(accountId: number, accountEmail: string): string {
  const accountHash = getAccountHash(accountId, accountEmail)

  return buildComposeHashSegments(accountHash, ComposeRouteType.Attachments)
}
