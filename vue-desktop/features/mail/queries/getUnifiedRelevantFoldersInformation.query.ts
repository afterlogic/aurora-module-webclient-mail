import { useQuery } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'

export interface UnifiedAccountFoldersParams {
  AccountID: number
  Folders: string[]
  UseListStatusIfPossible: boolean
}

export interface UnifiedRelevantFoldersInformationParams {
  AccountsData: UnifiedAccountFoldersParams[]
}

export function useGetUnifiedRelevantFoldersInformationQuery(
  params: Ref<UnifiedRelevantFoldersInformationParams | null>,
) {
  return useQuery({
    queryKey: computed(() => [
      'Mail',
      'GetUnifiedRelevantFoldersInformation',
      params.value ?? { AccountsData: [] },
    ]),
    enabled: computed(() => {
      const value = params.value

      return value != null && value.AccountsData.length > 0
    }),
    // Folder counts are applied into local state; keep data fresh only via explicit invalidation/refetch.
    staleTime: Infinity,
  })
}
