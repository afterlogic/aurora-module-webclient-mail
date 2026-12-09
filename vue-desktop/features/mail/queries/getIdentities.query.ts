import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'

import { queryClient } from '@/api-client'

import { postMailMethod } from '../utils/mailApi'
import { parseMailIdentities } from '../utils/parseMailAccountSettings'
import { parseMailAccountsModuleSettings } from '../utils/mailAccountsSettings'
import type { MailIdentity } from '../types/mailAccountSettings'

export const MAIL_IDENTITIES_QUERY_KEY = ['Mail', 'GetIdentities'] as const

export function selectMailIdentities(raw: unknown): MailIdentity[] {
  if (!Array.isArray(raw)) {
    return []
  }

  return raw.flatMap((entry) => {
    if (!entry || typeof entry !== 'object') {
      return []
    }

    const record = entry as Record<string, unknown>
    const accountId = Number(record.IdAccount)

    if (!Number.isFinite(accountId) || accountId <= 0) {
      return []
    }

    const identity = parseMailIdentities([entry], accountId)[0]

    return identity ? [identity] : []
  })
}

export async function fetchMailIdentities(signal?: AbortSignal): Promise<unknown> {
  return postMailMethod('GetIdentities', {}, signal)
}

export async function prefetchMailIdentities(): Promise<void> {
  const settings = parseMailAccountsModuleSettings()

  if (!settings.allowIdentities) {
    return
  }

  await queryClient.prefetchQuery({
    queryKey: MAIL_IDENTITIES_QUERY_KEY,
    queryFn: ({ signal }) => fetchMailIdentities(signal),
  })
}

export function useGetIdentitiesQuery() {
  const settings = parseMailAccountsModuleSettings()

  return useQuery({
    queryKey: MAIL_IDENTITIES_QUERY_KEY,
    enabled: computed(() => settings.allowIdentities),
    queryFn: async ({ signal }) => fetchMailIdentities(signal),
    select: selectMailIdentities,
  })
}
