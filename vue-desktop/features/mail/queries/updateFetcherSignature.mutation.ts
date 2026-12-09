import { useMutation } from '@tanstack/vue-query'

import { postMtaConnectorMethod } from '../utils/mailAccountsApi'

export function useUpdateFetcherSignatureMutation() {
  return useMutation({
    mutationFn: (parameters: Record<string, unknown>) => postMtaConnectorMethod('UpdateSignature', parameters),
  })
}
