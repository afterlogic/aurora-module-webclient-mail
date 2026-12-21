import { computed, ref, watch } from 'vue'

export interface MailMessagesNavigationKey {
  AccountID: number
  Folder: string
  Offset: number
}

interface MailMessagesQueryLoadingState {
  isFetching: { value: boolean }
  isPlaceholderData: { value: boolean }
  data: { value: unknown }
  navigationKey: { value: MailMessagesNavigationKey | null }
}

export function buildMailMessagesNavigationKey(
  params: { AccountID: number; Folder: string; Offset: number } | null,
): MailMessagesNavigationKey | null {
  if (!params) {
    return null
  }

  return {
    AccountID: params.AccountID,
    Folder: params.Folder,
    Offset: params.Offset,
  }
}

function serializeNavigationKey(key: MailMessagesNavigationKey | null): string {
  if (!key) {
    return ''
  }

  return `${key.AccountID}|${key.Folder}|${key.Offset}`
}

/**
 * Shows the loading notice while navigating or while the query provides
 * placeholder data from a previous list, for example after a search.
 * Background refetches, check-mail, and retry keep the current list visible.
 */
export function useMailMessageListLoading(messagesQuery: MailMessagesQueryLoadingState) {
  const isNavigationLoad = ref(false)
  let lastSerializedKey = ''

  watch(
    () => messagesQuery.navigationKey.value,
    (key) => {
      const serialized = serializeNavigationKey(key)

      if (lastSerializedKey !== '' && serialized !== lastSerializedKey) {
        isNavigationLoad.value = true
      }

      lastSerializedKey = serialized
    },
    { immediate: true },
  )

  watch(
    () => messagesQuery.isFetching.value,
    (fetching) => {
      if (!fetching) {
        isNavigationLoad.value = false
      }
    },
  )

  const isListLoading = computed(() => {
    if (messagesQuery.isPlaceholderData.value) {
      return true
    }

    if (!messagesQuery.isFetching.value) {
      return false
    }

    if (messagesQuery.data.value == null) {
      return true
    }

    return isNavigationLoad.value
  })

  const isBackgroundFetching = computed(
    () => messagesQuery.isFetching.value && !isListLoading.value,
  )

  async function retryListLoad(refetch: () => Promise<unknown>): Promise<void> {
    await refetch()
  }

  return {
    isListLoading,
    isBackgroundFetching,
    retryListLoad,
  }
}
