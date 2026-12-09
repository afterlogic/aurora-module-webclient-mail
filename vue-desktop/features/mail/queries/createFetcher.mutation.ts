import { useMutation } from '@tanstack/vue-query'

import { postMtaConnectorMethod } from '../utils/mailAccountsApi'

export function useCreateFetcherMutation() {
  return useMutation({
    mutationFn: (parameters: Record<string, unknown>) => postMtaConnectorMethod('CreateFetcher', parameters),
  })
}
