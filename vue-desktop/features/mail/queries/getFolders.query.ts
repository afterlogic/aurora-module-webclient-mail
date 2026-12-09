import { useQuery } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'

import { postMailMethod } from '../utils/mailApi'

export function useGetMailFoldersQuery(accountId: Ref<number | null | undefined>) {
  return useQuery({
    queryKey: computed(() => ['Mail', 'GetFolders', { AccountID: accountId.value }]),
    enabled: computed(() => accountId.value != null && accountId.value > 0),
    queryFn: async ({ queryKey, signal }) => {
      const parameters = queryKey[2] as { AccountID?: number | null }

      return postMailMethod('GetFolders', { AccountID: parameters?.AccountID ?? null }, signal)
    },
  })
}
