import { useMutation } from '@tanstack/vue-query'

import { getAjax } from '@/api/ajax'
import { isFailedApiResult, shouldDisplayApiError } from '@/api/processApiResponse'
import { showErrorByCode } from '@/commons/utils/apiErrors'

export interface SaveMessageParams {
  AccountID: number
  To?: string
  Cc?: string
  Bcc?: string
  Subject?: string
  Text?: string
  IsHtml?: boolean
  Importance?: number
  SendReadingConfirmation?: boolean
  Attachments?: Record<string, unknown>
  InReplyTo?: string
  References?: string
  Sensitivity?: number
  DraftUid?: string
  DraftFolder?: string
  DraftInfo?: unknown[]
  IdentityID?: number
  FetcherID?: number
  AliasID?: number
}

export function useSaveMessageMutation() {
  return useMutation({
    mutationFn: async (params: SaveMessageParams) => {
      const response = await getAjax().post({
        module: 'Mail',
        method: 'SaveMessage',
        parameters: params,
      })

      if (isFailedApiResult(response.Result)) {
        if (shouldDisplayApiError(response.ErrorCode)) {
          showErrorByCode(response)
        }

        throw new Error('Mail compose API request failed')
      }

      return response.Result
    },
  })
}
