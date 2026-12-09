import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'

import { getRawSetting } from '@/commons/utils/settings'

import { postMailMethod } from '../utils/mailApi'
import { parseMailServerList } from '../utils/parseMailAccountSettings'

function getBootstrapTenantId(): number {
  const raw = getRawSetting('Core.TenantId')

  if (raw == null) {
    return 0
  }

  const parsed = typeof raw === 'number' ? raw : Number(raw)

  return Number.isFinite(parsed) ? parsed : 0
}

export function useGetMailServersQuery(enabled = true) {
  const tenantId = getBootstrapTenantId()

  return useQuery({
    queryKey: computed(() => ['Mail', 'GetServers', tenantId]),
    enabled: computed(() => enabled),
    queryFn: async ({ signal }) =>
      postMailMethod('GetServers', { TenantId: tenantId, Offset: 0, Limit: 100, Search: '' }, signal),
    select: parseMailServerList,
  })
}
