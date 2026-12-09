import { useQuery } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'

import type { MailAutoresponderSettings } from '../types/mailAccountSettings'

function parseUnixTimestamp(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value !== 0) {
    return Math.trunc(value)
  }

  if (typeof value === 'string' && value !== '') {
    const parsed = Number(value)

    if (Number.isFinite(parsed) && parsed !== 0) {
      return Math.trunc(parsed)
    }
  }

  return null
}

function parseMailAutoresponder(raw: unknown): MailAutoresponderSettings {
  const record =
    raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}

  return {
    Enable: record.Enable === true,
    Subject: typeof record.Subject === 'string' ? record.Subject : '',
    Message: typeof record.Message === 'string' ? record.Message : '',
    Scheduled: record.Scheduled === true,
    Start: parseUnixTimestamp(record.Start),
    End: parseUnixTimestamp(record.End),
  }
}

export function useGetMailAutoresponderQuery(
  accountId: Ref<number | null>,
  enabled: Ref<boolean>,
) {
  return useQuery({
    queryKey: computed(() => ['Mail', 'GetAutoresponder', { AccountID: accountId.value }]),
    // AccountID may be negative (legacy hashed ids); only exclude unset (null/0).
    enabled: computed(() => enabled.value && accountId.value != null && accountId.value !== 0),
    select: parseMailAutoresponder,
  })
}
