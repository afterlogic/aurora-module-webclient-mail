import { getAjax } from '@/api/ajax'
import { isFailedApiResult, shouldDisplayApiError } from '@/api/processApiResponse'
import { showErrorByCode } from '@/commons/utils/apiErrors'
import { isServerModuleAvailable } from '@/commons/utils/settings'

import {
  ALIASES_SERVER_MODULE_NAME,
  FETCHERS_SERVER_MODULE_NAME,
} from './mailAccountsSettings'

async function postOptionalModuleMethod<Params extends Record<string, unknown>>(
  moduleName: string,
  method: string,
  parameters: Params,
  signal?: AbortSignal,
): Promise<unknown> {
  if (!isServerModuleAvailable(moduleName)) {
    throw new Error(`${moduleName} module is not available`)
  }

  const response = await getAjax().post({
    module: moduleName,
    method,
    parameters,
    signal,
  })

  if (isFailedApiResult(response.Result)) {
    if (shouldDisplayApiError(response.ErrorCode)) {
      showErrorByCode(response)
    }

    throw new Error(`${moduleName} API request failed`)
  }

  return response.Result
}

export async function postMtaConnectorMethod<Params extends Record<string, unknown>>(
  method: string,
  parameters: Params,
  signal?: AbortSignal,
): Promise<unknown> {
  return postOptionalModuleMethod(FETCHERS_SERVER_MODULE_NAME, method, parameters, signal)
}

export async function postCpanelIntegratorMethod<Params extends Record<string, unknown>>(
  method: string,
  parameters: Params,
  signal?: AbortSignal,
): Promise<unknown> {
  return postOptionalModuleMethod(ALIASES_SERVER_MODULE_NAME, method, parameters, signal)
}

export async function postOAuthIntegratorMethod<Params extends Record<string, unknown>>(
  method: string,
  parameters: Params,
  signal?: AbortSignal,
): Promise<unknown> {
  return postOptionalModuleMethod('OAuthIntegratorWebclient', method, parameters, signal)
}
