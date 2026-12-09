import { getAjax } from '@/api/ajax'
import { isFailedApiResult, shouldDisplayApiError } from '@/api/processApiResponse'
import { showErrorByCode } from '@/commons/utils/apiErrors'
import { useMutation } from '@tanstack/vue-query'

export interface FilesForUploadItem {
  Hash: string
  NewHash?: string
  TempName?: string
  Name?: string
  MimeType?: string
  Size?: number
  ThumbnailUrl?: string
  ViewUrl?: string
  Actions?: {
    view?: {
      url?: string
    }
    download?: {
      url?: string
    }
  }
}

export interface GetFilesForUploadParams {
  Hashes: string[]
}

async function getFilesForUpload(params: GetFilesForUploadParams): Promise<FilesForUploadItem[]> {
  const response = await getAjax().post({
    module: 'Files',
    method: 'GetFilesForUpload',
    parameters: params,
  })

  if (isFailedApiResult(response.Result)) {
    if (shouldDisplayApiError(response.ErrorCode)) {
      showErrorByCode(response)
    }

    throw new Error('Files API request failed')
  }

  if (!Array.isArray(response.Result)) {
    return []
  }

  return response.Result as FilesForUploadItem[]
}

export function useGetFilesForUploadMutation() {
  return useMutation({
    mutationFn: getFilesForUpload,
  })
}
