import { ComposeRouteType } from '../config/replyTypes'

/**
 * Tracks compose message routes that are already represented in the form
 * (e.g. after a local save) so useComposeMessageLoad does not overwrite user edits.
 */
export function buildComposeMessageRouteKey(
  routeType: string,
  messageFolderName: string,
  messageUid: string,
): string {
  return `${routeType}:${messageFolderName}:${messageUid}`
}

export function buildComposeDraftRouteKey(folderFullName: string, uid: string): string {
  return buildComposeMessageRouteKey(ComposeRouteType.Drafts, folderFullName, uid)
}

const loadedMessageRouteKey = { value: '' }

export function getComposeLoadedMessageRouteKey(): string {
  return loadedMessageRouteKey.value
}

export function setComposeLoadedMessageRouteKey(routeKey: string): void {
  loadedMessageRouteKey.value = routeKey
}

export function clearComposeLoadedMessageRouteKey(): void {
  loadedMessageRouteKey.value = ''
}

export function isComposeMessageRouteLoaded(routeKey: string): boolean {
  return loadedMessageRouteKey.value === routeKey
}
