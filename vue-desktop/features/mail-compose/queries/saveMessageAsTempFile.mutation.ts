import { useMutation } from '@tanstack/vue-query'

import { getAjax } from '@/api/ajax'
import { isFailedApiResult, shouldDisplayApiError } from '@/api/processApiResponse'
import { showErrorByCode } from '@/commons/utils/apiErrors'

export interface SaveMessageAsTempFileParams {
  AccountID: number
  MessageFolder: string
  MessageUid: string
  FileName: string
}

export interface SaveMessageAsTempFileResult {
  TempName?: string
  Name?: string
  MimeType?: string
  Size?: number
  Hash?: string
}

function parseSaveMessageAsTempFileResult(result: unknown): SaveMessageAsTempFileResult | null {
  if (!result || typeof result !== 'object') {
    return null
  }

  return result as SaveMessageAsTempFileResult
}

export function useSaveMessageAsTempFileMutation() {
  return useMutation({
    mutationFn: async (params: SaveMessageAsTempFileParams) => {
      const response = await getAjax().post({
        module: 'Mail',
        method: 'SaveMessageAsTempFile',
        parameters: params,
      })

      if (isFailedApiResult(response.Result)) {
        if (shouldDisplayApiError(response.ErrorCode)) {
          showErrorByCode(response)
        }

        throw new Error('Mail compose API request failed')
      }

      return parseSaveMessageAsTempFileResult(response.Result)
    },
  })
}
