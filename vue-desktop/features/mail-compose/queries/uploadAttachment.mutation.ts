import { useMutation } from '@tanstack/vue-query'

import { getAjax, type ResultObject } from '@/api/ajax'
import {
  isFailedApiResult,
  processApiResponse,
  shouldDisplayApiError,
  type ApiRequestContext,
} from '@/api/processApiResponse'
import { getApiBaseUrl } from '@/commons/config/api'
import { AUTH_TOKEN_COOKIE_KEY } from '@/commons/config/cookies'
import { useSettingsStore } from '@/commons/store'
import { showErrorByCode } from '@/commons/utils/apiErrors'
import { ensureDeviceId } from '@/commons/utils/device'
import { parseApiResponseText } from '@/commons/utils/parseApiResponse'
import { cookieStorage } from '@/commons/utils/storages/storages'
import { parseComposeAttachmentActions } from '../utils/composeAttachmentActions'

export interface UploadAttachmentParams {
  AccountID: number
}

export interface UploadAttachmentResult {
  TempName: string
  Name?: string
  MimeType: string
  Size: number
  Hash: string
  ThumbnailUrl?: string
  ViewUrl?: string
  DownloadUrl?: string
}

interface UploadAttachmentApiResult {
  Attachment?: UploadAttachmentResult
  Error?: unknown
}

export interface UploadAttachmentMutationParams extends UploadAttachmentParams {
  file: File
  signal?: AbortSignal
  onProgress?: (uploadedBytes: number, totalBytes: number) => void
}

function parseUploadAttachmentResult(raw: unknown): UploadAttachmentResult | null {
  if (!raw || typeof raw !== 'object') {
    return null
  }

  const attachment = (raw as UploadAttachmentApiResult).Attachment

  if (!attachment || typeof attachment !== 'object') {
    return null
  }

  const tempName = typeof attachment.TempName === 'string' ? attachment.TempName : ''

  if (tempName === '') {
    return null
  }

  const name = typeof attachment.Name === 'string' ? attachment.Name : ''

  return {
    TempName: tempName,
    Name: name !== '' ? name : undefined,
    MimeType: typeof attachment.MimeType === 'string' ? attachment.MimeType : '',
    Size: typeof attachment.Size === 'number' ? attachment.Size : 0,
    Hash: typeof attachment.Hash === 'string' ? attachment.Hash : '',
    ThumbnailUrl:
      typeof attachment.ThumbnailUrl === 'string' ? attachment.ThumbnailUrl : undefined,
    ViewUrl: parseComposeAttachmentActions(attachment).viewUrl,
    DownloadUrl: parseComposeAttachmentActions(attachment).downloadUrl,
  }
}

async function uploadMailAttachmentWithProgress(
  options: UploadAttachmentMutationParams,
): Promise<UploadAttachmentResult> {
  const { AccountID: accountId, file, signal, onProgress } = options
  const parameters: UploadAttachmentParams = { AccountID: accountId }
  const settingsStore = useSettingsStore()
  const tenant = settingsStore.tenantName ?? ''
  const bearerToken = cookieStorage.getItem(AUTH_TOKEN_COOKIE_KEY) ?? ''
  const formData = new FormData()

  formData.append('jua-post-type', 'ajax')
  formData.append('jua-uploader', file, file.name)
  formData.append('Module', 'Mail')
  formData.append('Method', 'UploadAttachment')
  formData.append('Parameters', JSON.stringify(parameters))
  formData.append('TenantName', tenant)

  return new Promise<UploadAttachmentResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest()

    xhr.open('POST', getApiBaseUrl())

    xhr.setRequestHeader('X-Client', 'WebClient')
    xhr.setRequestHeader('X-DeviceId', ensureDeviceId())

    if (bearerToken) {
      xhr.setRequestHeader('Authorization', `Bearer ${bearerToken}`)
    }

    xhr.withCredentials = import.meta.env.DEV

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress?.(event.loaded, event.total)
      }
    }

    xhr.onload = () => {
      try {
        const response = parseApiResponseText<
          ResultObject<UploadAttachmentApiResult | false>
        >(xhr.responseText)

        const request: ApiRequestContext = {
          module: 'Mail',
          method: 'UploadAttachment',
        }

        const processed = processApiResponse(response, request, () => undefined)

        if (isFailedApiResult(processed.Result)) {
          if (shouldDisplayApiError(processed.ErrorCode)) {
            showErrorByCode(processed)
          }

          reject(new Error('Mail attachment upload failed'))
          return
        }

        const parsed = parseUploadAttachmentResult(processed.Result)

        if (!parsed) {
          reject(new Error('Mail attachment upload returned invalid data'))
          return
        }

        resolve(parsed)
      } catch (error) {
        reject(error instanceof Error ? error : new Error('Mail attachment upload failed'))
      }
    }

    xhr.onerror = () => {
      reject(new Error('Mail attachment upload network error'))
    }

    xhr.onabort = () => {
      reject(new DOMException('Upload aborted', 'AbortError'))
    }

    if (signal) {
      if (signal.aborted) {
        xhr.abort()
        return
      }

      signal.addEventListener('abort', () => {
        xhr.abort()
      })
    }

    xhr.send(formData)
  })
}

export function useUploadAttachmentMutation() {
  return useMutation({
    mutationFn: async (params: UploadAttachmentMutationParams) => {
      if (params.onProgress) {
        return uploadMailAttachmentWithProgress(params)
      }

      const response = await getAjax().upload<UploadAttachmentParams, UploadAttachmentApiResult>({
        module: 'Mail',
        method: 'UploadAttachment',
        file: params.file,
        parameters: { AccountID: params.AccountID },
        signal: params.signal,
      })

      if (isFailedApiResult(response.Result)) {
        if (shouldDisplayApiError(response.ErrorCode)) {
          showErrorByCode(response)
        }

        throw new Error('Mail attachment upload failed')
      }

      const parsed = parseUploadAttachmentResult(response.Result)

      if (!parsed) {
        throw new Error('Mail attachment upload returned invalid data')
      }

      return parsed
    },
  })
}
