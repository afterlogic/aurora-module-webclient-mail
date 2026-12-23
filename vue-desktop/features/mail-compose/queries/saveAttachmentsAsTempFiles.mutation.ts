import { useMutation } from '@tanstack/vue-query'

import { getAjax } from '@/api/ajax'
import { isFailedApiResult, shouldDisplayApiError } from '@/api/processApiResponse'
import { showErrorByCode } from '@/commons/utils/apiErrors'

export interface SaveAttachmentsAsTempFilesParams {
  AccountID: number
  Attachments: string[]
}

function parseSaveAttachmentsAsTempFilesResult(result: unknown): Map<string, string> {
  const tempNamesByHash = new Map<string, string>()

  if (!result || typeof result !== 'object') {
    return tempNamesByHash
  }

  for (const [tempName, hash] of Object.entries(result)) {
    if (tempName !== '' && typeof hash === 'string' && hash !== '') {
      tempNamesByHash.set(hash, tempName)
    }
  }

  return tempNamesByHash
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
