import { useMutation } from '@tanstack/vue-query'

import { postMtaConnectorMethod } from '../utils/mailAccountsApi'

export function useUpdateFetcherMutation() {
  return useMutation({
    mutationFn: (parameters: Record<string, unknown>) => postMtaConnectorMethod('UpdateFetcher', parameters),
  })
}
