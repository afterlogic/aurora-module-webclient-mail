import type { QueryClient } from '@tanstack/vue-query'

import type { GetMailMessagesParams } from '@/features/mail/queries/getMessages.query'
import {
  invalidateFolderQueries,
  removeMessageFromMailMessagesCacheForFolder,
  setMessagesRepliedInMailMessagesCache,
} from '@/features/mail/utils/mailMessagesQueryCache'
import { ReplyType } from '../config/replyTypes'

export function refreshComposeDraftFolderCache(
  queryClient: QueryClient,
  accountId: number,
  draftFolder: string,
): void {
  if (draftFolder === '') {
    return
  }

  void queryClient.invalidateQueries({
    predicate: (query) => {
      if (query.queryKey[0] !== 'Mail') {
        return false
      }

      const method = query.queryKey[1]

      if (method !== 'GetMessages' && method !== 'GetUnifiedMailboxMessages') {
        return false
      }

      const params = query.queryKey[2] as GetMailMessagesParams | undefined

      if (!params) {
        return false
      }

      return params.AccountID === accountId && params.Folder === draftFolder
    },
  })

  void invalidateFolderQueries(queryClient)
}

export function markComposeReplyInMessagesCache(
  queryClient: QueryClient,
  accountId: number,
  folder: string,
  uid: string,
  replyType: string,
): void {
  const isReply = replyType === ReplyType.Reply || replyType === ReplyType.ReplyAll
  const isForward =
    replyType === ReplyType.Forward || replyType === ReplyType.ForwardAsAttach

  setMessagesRepliedInMailMessagesCache(queryClient, accountId, folder, uid, {
    isReply,
    isForward,
  })
}

export function removeComposeDraftFromMessagesCache(
  queryClient: QueryClient,
  accountId: number,
  folder: string,
  uid: string,
): void {
  removeMessageFromMailMessagesCacheForFolder(queryClient, accountId, folder, uid)
}
