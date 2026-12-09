import { useMutation } from '@tanstack/vue-query'

import { getAjax } from '@/api/ajax'
import { isFailedApiResult, shouldDisplayApiError } from '@/api/processApiResponse'
import { showErrorByCode } from '@/commons/utils/apiErrors'

export interface SaveAttachmentsAsTempFilesParams {
  AccountID: number
  Attachments: string[]
}

function parseSaveAttachmentsAsTempFilesResult(result: unknown): Record<string, string> {
  if (!result || typeof result !== 'object') {
    return {}
  }

  return result as Record<string, string>
}

export function useSaveAttachmentsAsTempFilesMutation() {
  return useMutation({
    mutationFn: async (params: SaveAttachmentsAsTempFilesParams) => {
      const response = await getAjax().post({
        module: 'Mail',
        method: 'SaveAttachmentsAsTempFiles',
        parameters: params,
      })

      if (isFailedApiResult(response.Result)) {
        if (shouldDisplayApiError(response.ErrorCode)) {
          showErrorByCode(response)
        }

        throw new Error('Mail compose API request failed')
      }

      return parseSaveAttachmentsAsTempFilesResult(response.Result)
    },
  })
}
