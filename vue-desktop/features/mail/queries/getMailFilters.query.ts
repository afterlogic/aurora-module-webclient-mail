import { useQuery } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'

import type { MailFilter } from '../types/mailAccountSettings'

function parseMailFilters(raw: unknown): MailFilter[] {
  if (!Array.isArray(raw)) {
    return []
  }

  return raw.map((entry) => {
    const record =
      entry && typeof entry === 'object' && !Array.isArray(entry)
        ? (entry as Record<string, unknown>)
        : {}

    return {
      Enable: record.Enable === true || record.Enable === 1 || record.Enable === '1',
      Field: typeof record.Field === 'number' ? record.Field : Number(record.Field) || 0,
      Filter: typeof record.Filter === 'string' ? record.Filter : '',
      Condition:
        typeof record.Condition === 'number' ? record.Condition : Number(record.Condition) || 0,
      Action: typeof record.Action === 'number' ? record.Action : Number(record.Action) || 0,
      FolderFullName:
        typeof record.FolderFullName === 'string' ? record.FolderFullName : '',
      Email: typeof record.Email === 'string' ? record.Email : '',
    }
  })
}

export function useGetMailFiltersQuery(accountId: Ref<number | null>, enabled: Ref<boolean>) {
  return useQuery({
    queryKey: computed(() => ['Mail', 'GetFilters', { AccountID: accountId.value }]),
    enabled: computed(() => enabled.value && accountId.value != null && accountId.value > 0),
    select: parseMailFilters,
  })
}
