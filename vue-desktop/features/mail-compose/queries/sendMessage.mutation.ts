import { useMutation } from '@tanstack/vue-query'

import { getAjax } from '@/api/ajax'
import { isFailedApiResult, shouldDisplayApiError } from '@/api/processApiResponse'
import { showErrorByCode } from '@/commons/utils/apiErrors'

export interface SendMessageParams {
  AccountID: number
  To: string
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
  SentFolder?: string
  DraftInfo?: unknown[]
  IdentityID?: number
  FetcherID?: number
  AliasID?: number
  Recipients?: string[]
  IsQuickReply?: boolean
}

export function useSendMessageMutation() {
  return useMutation({
    mutationFn: async (params: SendMessageParams) => {
      const response = await getAjax().post({
        module: 'Mail',
        method: 'SendMessage',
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
