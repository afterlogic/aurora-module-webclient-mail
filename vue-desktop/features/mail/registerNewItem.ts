import type { Router } from 'vue-router'

import { useAppNewItemStore } from '@/commons/store/appNewItem.store'
import { useSettingsStore } from '@/commons/store'
import { isAppModuleConfigured } from '@/commons/utils/appModules'
import { t } from '@/commons/i18n/i18n'
import { buildMailComposeHash } from '@/features/mail-compose/utils/buildComposeLinks'

import { getMailPath } from './config/hashModuleNames'
import { navigateToComposePath } from './utils/composeNavigation'
import { parseMailAccounts } from './utils/parseMailAccounts'

export function registerMailNewItem(router: Router): void {
  if (!isAppModuleConfigured('mail')) {
    return
  }

  const newItemStore = useAppNewItemStore()

  newItemStore.registerItem({
    id: 'mail',
    title: t('MAILWEBCLIENT/ACTION_NEW_MESSAGE'),
    className: 'item_mail',
    order: 1,
    column: 1,
    handler: () => {
      const settingsStore = useSettingsStore()
      const accounts = parseMailAccounts(settingsStore.get('Mail.Accounts'))
      const account = accounts[0]

      if (!account) {
        return
      }

      const composePath = buildMailComposeHash(account.AccountID, account.Email).replace(/^#/, '/')

      if (router.currentRoute.value.path.startsWith(getMailPath())) {
        void navigateToComposePath(router, composePath)
        return
      }

      void router.push(getMailPath()).then(() => {
        void navigateToComposePath(router, composePath)
      })
    },
  })
}
