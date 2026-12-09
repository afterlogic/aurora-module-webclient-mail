import {
  ComposeRouteType,
  MESSAGE_COMPOSE_ROUTE_TYPES,
  OBJECT_COMPOSE_ROUTE_TYPES,
  type ComposeRouteTypeValue,
} from '../config/replyTypes'
import type { ComposeMode, ComposeRoute } from '../types/compose'
import { parseComposeToAddr } from './parseComposeToAddr'
import { resolveMessageIdentifiers } from './resolveMessageIdentifiers'

function decodeRouteSegment(segment: string): string {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

export function resolveComposeMode(routeType: ComposeRouteTypeValue): ComposeMode {
  switch (routeType) {
    case ComposeRouteType.Drafts:
      return 'draft'
    case ComposeRouteType.To:
      return 'to'
    case ComposeRouteType.Data:
      return 'data'
    case ComposeRouteType.Attachments:
      return 'attachments'
    case ComposeRouteType.Reply:
    case ComposeRouteType.ReplyAll:
    case ComposeRouteType.Resend:
    case ComposeRouteType.Forward:
    case ComposeRouteType.ForwardAsAttach:
      return 'reply'
    default:
      return 'new'
  }
}

/**
 * Port of legacy LinksUtils.parseCompose from modules/MailWebclient/js/utils/Links.js
 */
export function parseComposeRouteSegments(
  segments: string[],
  fallbackAccountId: number | null = null,
): ComposeRoute {
  const accountHash = segments[0] ?? ''
  const routeType = (segments[1] ?? '') as ComposeRouteTypeValue

  let object: unknown | null = null
  let toAddr = null
  let messageFolderName = ''
  let messageUid = ''

  if (OBJECT_COMPOSE_ROUTE_TYPES.has(routeType) && segments.length > 2) {
    object =
      routeType === ComposeRouteType.ForwardAsAttach
        ? segments[4] ?? null
        : segments[2] ?? null
  }

  if (routeType === ComposeRouteType.To && segments.length > 2) {
    const rawTo = segments.slice(2).map(decodeRouteSegment).join('/')
    toAddr = parseComposeToAddr(rawTo)
  }

  const isMessageRoute = MESSAGE_COMPOSE_ROUTE_TYPES.has(routeType) && segments.length > 2

  if (isMessageRoute) {
    const rawFolder = decodeRouteSegment(segments[2] ?? '')
    const rawUid = segments[3] ?? ''
    const identifiers = resolveMessageIdentifiers(
      fallbackAccountId ?? 0,
      rawFolder,
      rawUid,
    )

    messageFolderName = identifiers.folder
    messageUid = identifiers.uid
  }

  return {
    accountHash,
    routeType,
    toAddr,
    object,
    messageFolderName,
    messageUid,
    mode: resolveComposeMode(routeType),
  }
}

export function getComposeRouteSegments(routePath: string): string[] {
  const normalizedPath = routePath.replace(/^\/mail-compose\/?/, '')

  if (!normalizedPath) {
    return []
  }

  return normalizedPath.split('/').filter((segment) => segment.length > 0)
}
