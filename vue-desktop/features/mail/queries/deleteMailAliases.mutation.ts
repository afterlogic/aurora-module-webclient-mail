import { useMutation } from '@tanstack/vue-query'

import { postCpanelIntegratorMethod } from '../utils/mailAccountsApi'

export function useDeleteAliasesMutation() {
  return useMutation({
    mutationFn: (parameters: Record<string, unknown>) => postCpanelIntegratorMethod('DeleteAliases', parameters),
  })
}
