import { markRaw } from 'vue'

import { isAppModuleConfigured } from '@/commons/utils/appModules'

import { registerSettingsTab } from '@/features/settings/utils/settingsTabsRegistry'

import MailAccountsSettingsPane from './components/settings/accounts/MailAccountsSettingsPane.vue'
import MailSettingsForm from './components/settings/MailSettingsForm.vue'
import {
  getMailAccountsSettingsTabTitleKey,
  isMailAccountsSettingsTabVisible,
} from './utils/mailAccountsSettings'
import { isMailSettingsTabVisible } from './utils/mailSettings'

export function registerMailSettingsTabs(): void {
  if (!isAppModuleConfigured('mail')) {
    return
  }

  registerSettingsTab({
    name: 'mail',
    titleKey: 'MAILWEBCLIENT/LABEL_SETTINGS_TAB',
    component: markRaw(MailSettingsForm),
    visible: isMailSettingsTabVisible,
  })

  registerSettingsTab({
    name: 'mail-accounts',
    titleKey: getMailAccountsSettingsTabTitleKey(),
    component: markRaw(MailAccountsSettingsPane),
    visible: isMailAccountsSettingsTabVisible,
  })
}
