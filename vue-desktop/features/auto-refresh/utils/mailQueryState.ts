import { queryClient } from '@/api-client'

import { isUnifiedInboxFolder } from '@/features/mail/utils/unifiedMailboxLabels'

const MAIL_MESSAGES_QUERY_KEYS = [
  ['Mail', 'GetMessages'],
  ['Mail', 'GetUnifiedMailboxMessages'],
] as const

export function hasActiveMailMessagesListQueries(): boolean {
  return MAIL_MESSAGES_QUERY_KEYS.some(
    (queryKey) => queryClient.getQueryCache().findAll({ queryKey }).length > 0,
  )
}

export function isMailSearchActive(): boolean {
  for (const queryKey of MAIL_MESSAGES_QUERY_KEYS) {
    const hasActiveSearch = queryClient
      .getQueryCache()
      .findAll({ queryKey })
      .some((query) => {
        const params = query.queryKey[2]

        if (!params || typeof params !== 'object') {
          return false
        }

        const search = (params as { Search?: string }).Search

        return typeof search === 'string' && search.trim() !== ''
      })

    if (hasActiveSearch) {
      return true
    }
  }

  return false
}

export function isUnifiedInboxMessagesListActive(): boolean {
  return queryClient
    .getQueryCache()
    .findAll({ queryKey: ['Mail', 'GetUnifiedMailboxMessages'] })
    .some((query) => {
      const params = query.queryKey[2]

      if (!params || typeof params !== 'object') {
        return false
      }

      const folder = (params as { Folder?: string }).Folder

      return typeof folder === 'string' && isUnifiedInboxFolder(folder)
    })
}
