import { useMutation } from '@tanstack/vue-query'

import { postCpanelIntegratorMethod } from '../utils/mailAccountsApi'

export function useAddAliasMutation() {
  return useMutation({
    mutationFn: (parameters: Record<string, unknown>) => postCpanelIntegratorMethod('AddNewAlias', parameters),
  })
}
