import { getAppEntry, isNewTabAppEntry } from '@/commons/utils/appEntry'

const NEW_TAB_QUERY = 'message-newtab'

export function isComposeNewTab(): boolean {
  return isNewTabAppEntry(getAppEntry())
}

export function buildComposeNewTabUrl(hashPath: string): string {
  const normalizedHash = hashPath.startsWith('#') ? hashPath : `#${hashPath}`
  const { origin, pathname } = window.location

  return `${origin}${pathname}?${NEW_TAB_QUERY}${normalizedHash}`
}
