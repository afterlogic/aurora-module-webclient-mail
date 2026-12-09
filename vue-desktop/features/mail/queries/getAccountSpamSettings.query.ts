import { useQuery } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'

import type { MailAccountSpamSettings } from '../types/mailAccountSettings'

function parseAccountSpamSettings(raw: unknown): MailAccountSpamSettings {
  const record =
    raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}

  const allowList = Array.isArray(record.AllowList)
    ? record.AllowList.filter((entry): entry is string => typeof entry === 'string')
    : []
  const blockList = Array.isArray(record.BlockList)
    ? record.BlockList.filter((entry): entry is string => typeof entry === 'string')
    : []

  return {
    SpamScore: typeof record.SpamScore === 'number' ? record.SpamScore : Number(record.SpamScore) || 0,
    AllowList: allowList,
    BlockList: blockList,
  }
}

export function useGetAccountSpamSettingsQuery(
  accountId: Ref<number | null>,
  enabled: Ref<boolean>,
) {
  return useQuery({
    queryKey: computed(() => ['Mail', 'GetAccountSpamSettings', { AccountID: accountId.value }]),
    enabled: computed(() => enabled.value && accountId.value != null && accountId.value > 0),
    select: parseAccountSpamSettings,
  })
}
