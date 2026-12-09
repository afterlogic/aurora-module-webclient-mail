import { useQuery } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'

import { postCpanelIntegratorMethod } from '../utils/mailAccountsApi'
import { parseMailAliases } from '../utils/parseMailAccountSettings'
import {
  ALIASES_SERVER_MODULE_NAME,
  areMailAliasesAvailable,
} from '../utils/mailAccountsSettings'

export function getMailAliasesQueryKey(accountId: number) {
  return [ALIASES_SERVER_MODULE_NAME, 'GetAliases', accountId] as const
}

export async function fetchMailAliases(accountId: number, signal?: AbortSignal): Promise<unknown> {
  return postCpanelIntegratorMethod('GetAliases', { AccountID: accountId }, signal)
}

function selectMailAliases(raw: unknown) {
  const aliases = (raw as { ObjAliases?: unknown })?.ObjAliases

  return parseMailAliases(aliases)
}

export function useGetAliasesQuery(accountId: Ref<number>) {
  return useQuery({
    queryKey: computed(() => getMailAliasesQueryKey(accountId.value)),
    enabled: computed(() => areMailAliasesAvailable() && accountId.value > 0),
    queryFn: async ({ signal }) => fetchMailAliases(accountId.value, signal),
    select: selectMailAliases,
  })
}
