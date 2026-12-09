import { useQuery } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'

import {
  fetchMailIdentities,
  MAIL_IDENTITIES_QUERY_KEY,
} from '@/features/mail/queries/getIdentities.query'
import {
  fetchMailFetchers,
  getMailFetchersQueryKey,
} from '@/features/mail/queries/getFetchers.query'
import {
  fetchMailAliases,
  getMailAliasesQueryKey,
} from '@/features/mail/queries/getAliases.query'

export function useGetComposeIdentitiesQuery(enabled: Ref<boolean>) {
  return useQuery({
    queryKey: MAIL_IDENTITIES_QUERY_KEY,
    queryFn: ({ signal }) => fetchMailIdentities(signal),
    enabled,
  })
}

export function useGetComposeFetchersQuery(accountId: Ref<number | null>, enabled: Ref<boolean>) {
  return useQuery({
    queryKey: computed(() => getMailFetchersQueryKey(accountId.value ?? 0)),
    enabled: computed(() => enabled.value && accountId.value != null && accountId.value > 0),
    queryFn: async ({ signal }) => fetchMailFetchers(accountId.value as number, signal),
  })
}

export function useGetComposeAliasesQuery(accountId: Ref<number | null>, enabled: Ref<boolean>) {
  return useQuery({
    queryKey: computed(() => getMailAliasesQueryKey(accountId.value ?? 0)),
    enabled: computed(() => enabled.value && accountId.value != null && accountId.value > 0),
    queryFn: async ({ signal }) => fetchMailAliases(accountId.value as number, signal),
  })
}
