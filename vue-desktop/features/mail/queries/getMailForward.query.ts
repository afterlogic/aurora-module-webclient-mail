import { useQuery } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'

import type { MailForwardSettings } from '../types/mailAccountSettings'
import { postMailMethod } from '../utils/mailApi'

function parseMailForward(raw: unknown): MailForwardSettings {
  const record =
    raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}

  return {
    Enable: record.Enable === true,
    Email: typeof record.Email === 'string' ? record.Email : '',
    // Match legacy CForwardModel.parse: !!oData.KeepMessageCopy
    KeepMessageCopy: record.KeepMessageCopy === true,
  }
}

export function useGetMailForwardQuery(accountId: Ref<number | null>, enabled: Ref<boolean>) {
  return useQuery({
    queryKey: computed(() => ['Mail', 'GetForward', { AccountID: accountId.value }]),
    enabled: computed(() => enabled.value && accountId.value != null && accountId.value > 0),
    queryFn: async ({ queryKey, signal }) => {
      const parameters = queryKey[2] as { AccountID: number | null }
      return postMailMethod('GetForward', { AccountID: parameters.AccountID }, signal)
    },
    select: parseMailForward,
  })
}
