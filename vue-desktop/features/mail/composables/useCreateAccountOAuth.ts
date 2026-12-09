import { OAUTH_REDIRECT_COOKIE_KEY, OAUTH_SCOPES_COOKIE_KEY } from '@/commons/config/cookies'
import { useReportPanel } from '@/commons/composables/useReportPanel'
import { t } from '@/commons/i18n/i18n'
import { getModuleErrorMessage } from '@/commons/utils/moduleErrors'
import { buildOAuthConnectPopupUrl } from '@/commons/utils/oauthBackend'
import { cookieStorage } from '@/commons/utils/storages/storages'

import { addMailAccountToBootstrap } from '../utils/updateMailAccountsBootstrap'
import { useCreateOAuthMailAccountMutation } from '../queries/createOAuthMailAccount.mutation'

export function useCreateAccountOAuth(onAccountCreated: (accountId: number) => void) {
  const createOAuthMutation = useCreateOAuthMailAccountMutation()
  const { showError } = useReportPanel()
  let activePopup: Window | null = null

  function startOAuthFlow(oauthType: string): void {
    if (oauthType === '' || createOAuthMutation.isPending.value) {
      return
    }

    if (activePopup) {
      activePopup.focus()
      return
    }

    const scopes = ['mail']
    cookieStorage.setItem(OAUTH_SCOPES_COOKIE_KEY, scopes.join('|'))
    cookieStorage.setItem(OAUTH_REDIRECT_COOKIE_KEY, 'connect')

    const width = Math.ceil(window.screen.width * 0.8)
    const height = Math.ceil(window.screen.height * 0.8)
    const left = Math.ceil((window.screen.width - width) / 2)
    const top = Math.ceil((window.screen.height - height) / 2)
    const popup = window.open(
      buildOAuthConnectPopupUrl(oauthType, scopes),
      '_blank',
      `popup,width=${width},height=${height},left=${left},top=${top}`,
    )
    if (!popup) {
      return
    }

    activePopup = popup
    const callbackName = `${oauthType}ConnectCallback`
    const callbacks = window as unknown as Record<string, unknown>

    function finishOAuthFlow(): void {
      window.clearInterval(intervalId)
      delete callbacks[callbackName]
      activePopup = null
    }

    callbacks[callbackName] = async (
      result: { type: string; name: string; email: string } | false,
      errorCode?: string | number,
      moduleName?: string,
    ) => {
      finishOAuthFlow()

      if (!result) {
        const errorMessage = getModuleErrorMessage({
          ErrorCode: Number(errorCode),
          Module: moduleName,
        })
        showError(errorMessage || t('COREWEBCLIENT/ERROR_UNKNOWN_ERROR'))
        return
      }

      try {
        const { type, name, email } = result
        const rawAccount = await createOAuthMutation.mutateAsync({
          OAuthAccountData: { type, name, email },
        })
        const account = addMailAccountToBootstrap(rawAccount)

        if (account) {
          onAccountCreated(account.AccountID)
          return
        }
      } catch {
        // The API wrapper reports the server error.
      }

      showError(t('MAILWEBCLIENT/ERROR_CREATE_ACCOUNT'))
    }

    const intervalId = window.setInterval(() => {
      if (!popup.closed) {
        return
      }

      finishOAuthFlow()
      window.location.reload()
    }, 1000)
  }

  return { startOAuthFlow }
}
