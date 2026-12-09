import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'

import type { SortOrderValue } from '../config/messageTypes'
import { postMailMethod } from '../utils/mailApi'
import {
  buildGetMessagesByUidsApiParams,
  type MailMessagesByUidsApiParams,
} from '../utils/mailApiUids'
import { isUnifiedInboxFolder } from '../utils/unifiedMailboxLabels'

export interface GetMailMessagesParams {
  AccountID: number
  Folder: string
  Offset: number
  Limit: number
  Search: string
  Filters: string
  UseThreading: boolean
  SortBy: string
  SortOrder: SortOrderValue
  InboxUidnext?: string
}

export interface GetUnifiedMailboxMessagesApiParams {
  Offset: number
  Limit: number
  Search: string
  Filters: string
  UseThreading: boolean
  InboxUidnext: string
  SortOrder: SortOrderValue
}

export type MailMessagesListMethod = 'GetMessages' | 'GetUnifiedMailboxMessages'

export type MailMessagesListQueryKey = readonly [
  'Mail',
  MailMessagesListMethod,
  GetMailMessagesParams,
]

export interface GetMailMessagesByUidsRequest extends MailMessagesByUidsApiParams {
  parentUid?: string
  accountEmail?: string
}

function toUnifiedMailboxApiParams(
  params: GetMailMessagesParams,
): GetUnifiedMailboxMessagesApiParams {
  return {
    Offset: params.Offset,
    Limit: params.Limit,
    Search: params.Search,
    Filters: params.Filters,
    UseThreading: params.UseThreading,
    InboxUidnext: params.InboxUidnext ?? '',
    SortOrder: params.SortOrder,
  }
}

export function buildMailMessagesListQueryKey(
  params: GetMailMessagesParams | null,
): MailMessagesListQueryKey | null {
  if (!params) {
    return null
  }

  if (isUnifiedInboxFolder(params.Folder)) {
    return ['Mail', 'GetUnifiedMailboxMessages', params]
  }

  return ['Mail', 'GetMessages', params]
}

export function useGetMailMessagesQuery(params: Ref<GetMailMessagesParams | null>) {
  return useQuery({
    queryKey: computed(() => {
      const listParams = params.value

      if (!listParams) {
        return ['Mail', 'GetMessages', { AccountID: 0, Folder: '' }] as const
      }

      return buildMailMessagesListQueryKey(listParams) ?? ['Mail', 'GetMessages', listParams]
    }),
    enabled: computed(() => {
      const listParams = params.value

      return listParams != null && listParams.Folder !== ''
    }),
    placeholderData: keepPreviousData,
    queryFn: async ({ queryKey, signal }) => {
      const method = queryKey[1] as MailMessagesListMethod
      const listParams = queryKey[2] as GetMailMessagesParams

      if (method === 'GetUnifiedMailboxMessages') {
        return postMailMethod(
          'GetUnifiedMailboxMessages',
          toUnifiedMailboxApiParams(listParams) as unknown as Record<string, unknown>,
          signal,
        )
      }

      return postMailMethod(
        'GetMessages',
        listParams as unknown as Record<string, unknown>,
        signal,
      )
    },
  })
}

export function useGetMailMessagesByUidsQuery(
  params: Ref<GetMailMessagesByUidsRequest | null>,
) {
  return useQuery({
    queryKey: computed(() => {
      const value = params.value

      if (!value) {
        return ['Mail', 'GetMessagesByUids', null]
      }

      return ['Mail', 'GetMessagesByUids', buildGetMessagesByUidsApiParams(value)]
    }),
    enabled: computed(() => {
      const value = params.value
      return value != null && value.Uids.length > 0
    }),
  })
}
