import { getStringSetting } from '@/commons/utils/settings'
import { sessionStorage } from '@/commons/utils/storages/storages'

const MAILTO_ASKED_STORAGE_KEY = 'aurora_mail_is-mailto-asked'

export function isAvailableRegisterMailto(): boolean {
  return typeof window.navigator?.registerProtocolHandler === 'function'
}

export function registerMailto(registerOnce = false): void {
  if (!isAvailableRegisterMailto()) {
    return
  }

  if (registerOnce && sessionStorage.getItem(MAILTO_ASKED_STORAGE_KEY) === 'true') {
    return
  }

  const siteName = getStringSetting('Core.SiteName', '')
  const appPath = window.location.pathname

  ;(window.navigator as Navigator & {
    registerProtocolHandler: (scheme: string, url: string, title: string) => void
  }).registerProtocolHandler(
    'mailto',
    `${appPath}#mail/compose/to/%s`,
    siteName !== '' ? siteName : 'WebMail',
  )

  sessionStorage.setItem(MAILTO_ASKED_STORAGE_KEY, 'true')
}
