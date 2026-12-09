import { getAjax } from '@/api/ajax'
import { isFailedApiResult, shouldDisplayApiError } from '@/api/processApiResponse'
import { getApiBaseUrl } from '@/commons/config/api'
import { AUTH_TOKEN_COOKIE_KEY } from '@/commons/config/cookies'
import { useSettingsStore } from '@/commons/store'
import { showErrorByCode } from '@/commons/utils/apiErrors'
import { ensureDeviceId } from '@/commons/utils/device'
import { parseApiResponseText } from '@/commons/utils/parseApiResponse'
import { resolveWebclientActionUrl } from '@/commons/utils/resolveWebclientActionUrl'
import { cookieStorage } from '@/commons/utils/storages/storages'

import type { ResultObject } from '@/api/ajax'

const MODULE_NAME = 'ImportExportMailPlugin'

export async function postImportExportMailMethod<Params extends Record<string, unknown>>(
  method: string,
  parameters: Params,
  signal?: AbortSignal,
): Promise<unknown> {
  const response = await getAjax().post({
    module: MODULE_NAME,
    method,
    parameters,
    signal,
  })

  if (isFailedApiResult(response.Result)) {
    if (shouldDisplayApiError(response.ErrorCode)) {
      showErrorByCode(response)
    }

    throw new Error('ImportExportMailPlugin API request failed')
  }

  return response.Result
}

export async function uploadImportMailArchive(options: {
  accountId: number
  folder: string
  file: File
  signal?: AbortSignal
}): Promise<void> {
  const settingsStore = useSettingsStore()
  const tenant = settingsStore.tenantName ?? ''
  const bearerToken = cookieStorage.getItem(AUTH_TOKEN_COOKIE_KEY) ?? ''
  const parameters = {
    AccountId: options.accountId,
    Folder: options.folder,
  }
  const formData = new FormData()

  formData.append('jua-post-type', 'ajax')
  formData.append('jua-uploader', options.file, options.file.name)
  formData.append('Module', MODULE_NAME)
  formData.append('Method', 'ImportMail')
  formData.append('Parameters', JSON.stringify(parameters))
  formData.append('TenantName', tenant)

  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()

    xhr.open('POST', getApiBaseUrl())
    xhr.setRequestHeader('X-Client', 'WebClient')
    xhr.setRequestHeader('X-DeviceId', ensureDeviceId())

    if (bearerToken) {
      xhr.setRequestHeader('Authorization', `Bearer ${bearerToken}`)
    }

    xhr.withCredentials = import.meta.env.DEV

    xhr.onload = () => {
      try {
        const response = parseApiResponseText<ResultObject<unknown>>(xhr.responseText)

        if (isFailedApiResult(response.Result)) {
          if (shouldDisplayApiError(response.ErrorCode)) {
            showErrorByCode(response)
          }

          reject(new Error('Import mail upload failed'))
          return
        }

        resolve()
      } catch (error) {
        reject(error instanceof Error ? error : new Error('Import mail upload failed'))
      }
    }

    xhr.onerror = () => {
      reject(new Error('Import mail upload network error'))
    }

    xhr.onabort = () => {
      reject(new DOMException('Upload aborted', 'AbortError'))
    }

    if (options.signal) {
      if (options.signal.aborted) {
        xhr.abort()
        return
      }

      options.signal.addEventListener('abort', () => {
        xhr.abort()
      })
    }

    xhr.send(formData)
  })
}

export function getImportExportDownloadUrl(zipFile: string): string {
  return resolveWebclientActionUrl(`?transfer-mail/export/${zipFile}`)
}
