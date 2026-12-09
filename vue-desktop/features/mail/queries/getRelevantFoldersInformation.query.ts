import { useQuery } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'

export interface RelevantFoldersInformationParams {
  AccountID: number
  Folders: string[]
  UseListStatusIfPossible: boolean
}

export function useGetRelevantFoldersInformationQuery(
  params: Ref<RelevantFoldersInformationParams | null>,
) {
  return useQuery({
    queryKey: computed(() => [
      'Mail',
      'GetRelevantFoldersInformation',
      params.value ?? { AccountID: 0, Folders: [], UseListStatusIfPossible: true },
    ]),
    enabled: computed(() => {
      const value = params.value

      return value != null && value.AccountID > 0 && value.Folders.length > 0
    }),
    // Folder counts are applied into local state; keep data fresh only via explicit invalidation/refetch.
    staleTime: Infinity,
  })
}
