import { useMutation } from '@tanstack/vue-query'

import { postCpanelIntegratorMethod } from '../utils/mailAccountsApi'

export function useUpdateAliasMutation() {
  return useMutation({
    mutationFn: (parameters: Record<string, unknown>) => postCpanelIntegratorMethod('UpdateAlias', parameters),
  })
}
