import { useMutation } from '@tanstack/vue-query'

import { postMtaConnectorMethod } from '../utils/mailAccountsApi'

export function useDeleteFetcherMutation() {
  return useMutation({
    mutationFn: (parameters: Record<string, unknown>) => postMtaConnectorMethod('DeleteFetcher', parameters),
  })
}
