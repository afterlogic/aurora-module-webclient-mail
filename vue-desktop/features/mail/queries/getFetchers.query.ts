import { useQuery } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'

import { postMtaConnectorMethod } from '../utils/mailAccountsApi'
import { parseMailFetchers } from '../utils/parseMailAccountSettings'
import {
  areMailFetchersAvailable,
  FETCHERS_SERVER_MODULE_NAME,
} from '../utils/mailAccountsSettings'

export function getMailFetchersQueryKey(accountId: number) {
  return [FETCHERS_SERVER_MODULE_NAME, 'GetFetchers', accountId] as const
}

export async function fetchMailFetchers(accountId: number, signal?: AbortSignal): Promise<unknown> {
  return postMtaConnectorMethod('GetFetchers', { AccountID: accountId }, signal)
}

export function useGetFetchersQuery(accountId: Ref<number>) {
  return useQuery({
    queryKey: computed(() => getMailFetchersQueryKey(accountId.value)),
    enabled: computed(() => areMailFetchersAvailable() && accountId.value > 0),
    queryFn: async ({ signal }) => fetchMailFetchers(accountId.value, signal),
    select: parseMailFetchers,
  })
}
