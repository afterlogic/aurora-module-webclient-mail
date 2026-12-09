import { useMutation } from '@tanstack/vue-query'

import { postMtaConnectorMethod } from '../utils/mailAccountsApi'

export function useUpdateFetcherSmtpSettingsMutation() {
  return useMutation({
    mutationFn: (parameters: Record<string, unknown>) => postMtaConnectorMethod('UpdateFetcherSmtpSettings', parameters),
  })
}
