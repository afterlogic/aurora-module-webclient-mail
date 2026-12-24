import type { QueryCacheNotifyEvent } from '@tanstack/query-core'

import { queryClient } from '@/api-client'

import {
  handleMailFolderCountsNotification,
  handleMailNewMessagesNotification,
} from './mailNotificationHandler'

function isSuccessfulFetch(
  event: QueryCacheNotifyEvent,
): event is Extract<QueryCacheNotifyEvent, { type: 'updated' }> {
  return event.type === 'updated' && event.action.type === 'success'
}

function handleMailQuerySuccess(method: string, data: unknown): void {
  switch (method) {
    case 'GetMessages':
    case 'GetUnifiedMailboxMessages':
      handleMailNewMessagesNotification(data)
      break
    case 'GetRelevantFoldersInformation':
    case 'GetUnifiedRelevantFoldersInformation':
      handleMailFolderCountsNotification(data)
      break
  }
}

export function subscribeToMailQueryCache(): () => void {
  return queryClient.getQueryCache().subscribe((event) => {
    if (!isSuccessfulFetch(event)) {
      return
    }

    const queryKey = event.query.queryKey

    if (queryKey[0] !== 'Mail' || typeof queryKey[1] !== 'string') {
      return
    }

    handleMailQuerySuccess(queryKey[1], event.query.state.data)
  })
}
