import { useQuery } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'

export function useGetMailQuotaQuery(accountId: Ref<number | null>, enabled: Ref<boolean>) {
  return useQuery({
    queryKey: computed(() => ['Mail', 'GetQuota', { AccountID: accountId.value }]),
    enabled: computed(() => enabled.value && accountId.value != null),
  })
}
