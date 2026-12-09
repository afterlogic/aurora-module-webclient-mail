import { ref } from 'vue'

import { queryClient } from '@/api-client'

import { FolderFilter } from '../config/folderTypes'

const waitForUnseenMessages = ref(false)

export function isWaitingForUnseenMessages(): boolean {
  return waitForUnseenMessages.value
}

export function requestUnseenMessageListRefresh(): void {
  waitForUnseenMessages.value = true
}

export function clearUnseenMessageListRefreshRequest(): void {
  waitForUnseenMessages.value = false
}

export function invalidateUnseenMessageListQueries(): void {
  void queryClient.invalidateQueries({
    queryKey: ['Mail', 'GetMessages'],
    refetchType: 'active',
  })
  void queryClient.invalidateQueries({
    queryKey: ['Mail', 'GetUnifiedMailboxMessages'],
    refetchType: 'active',
  })
}

export function onUnseenFilterRouteActivated(): void {
  requestUnseenMessageListRefresh()
}

export function shouldRemoveSeenMessagesFromList(filters: string): boolean {
  return filters === FolderFilter.Unseen && !waitForUnseenMessages.value
}
