import { defineAsyncComponent } from 'vue'

import type { DesktopModule } from '@/commons/desktopModules'
import { registerMailSettingsTabs } from '@/features/mail/registerSettingsTabs'
import { createMailComposeRoutes } from '@/features/mail-compose/router'
import { createMailRoutes } from '@/features/mail/router'
import { registerComposeLeaveGuard } from '@/features/mail-compose/utils/registerComposeLeaveGuard'
import { registerFilesMailIntegration } from '@/features/mail/registerFilesMailIntegration'
import { registerMailHeaderItem } from '@/features/mail/registerHeader'
import { openDebugReport } from '@/features/mail/utils/openDebugReport'
import { registerMailDebugInfo } from '@/features/mail/utils/registerMailDebugInfo'
import { registerMailWebclientComposeApi } from '@/features/mail-compose/utils/composePublicApi'
import { prefetchMailAccountsSubEntities } from '@/features/mail/utils/prefetchMailAccountsSubEntities'
import { registerMessageViewerPlugins } from '@/features/mail/registerMessageViewerPlugins'
import { registerComposePlugins } from '@/features/mail-compose/registerComposePlugins'
import { registerMailCustomLabels } from '@/features/mail-custom-labels/registerMailCustomLabels'
import { requestMessageNewTabData } from '@/features/mail/utils/messageNewTabData'
import { registerMailNewItem } from '@/features/mail/registerNewItem'
import { registerMailEmlFileViewExpand } from '@/features/mail-eml/registerMailEmlFileViewExpand'
import { registerAutoRefresh } from '@/features/auto-refresh/registerAutoRefresh'
import { useMailHeaderRegistration } from '@/features/mail/composables/useMailHeaderRegistration'
import { disposeMailUnseenCountForTests } from '@/features/mail/composables/useMailUnseenCount'

import {
  getFolderCountsGeneration,
  getPendingFolderCountChanges,
  isFolderCountsMethod,
} from '@/features/mail/utils/folderCountsSync'
import { queryClient } from '@/api-client'
import { isAppModuleConfigured } from '@/commons/utils/appModules'
import { applyApplicationData } from '@/features/bootstrap/utils/fetchApplicationData'
import MailAppHost from '@/features/mail/components/MailAppHost.vue'

function createRoutes() {
  return [...createMailComposeRoutes(), ...createMailRoutes()]
}

export default {
  settingsTabs: { order: 20, register: registerMailSettingsTabs },
  onSettingsMounted() {
    void prefetchMailAccountsSubEntities()
  },
  routes: createRoutes,
  newTabRoutes: createRoutes,
  registerRouteGuards: registerComposeLeaveGuard,
  async loadNewTabData() {
    const data = await requestMessageNewTabData()
    if (!data) {
      return false
    }

    applyApplicationData(data.bootstrap)
    for (const { key, data: result, updatedAt } of data.queries) {
      queryClient.setQueryData(key, result, { updatedAt })
    }
    return true
  },
  registerMain(router) {
    if (isAppModuleConfigured('mail')) {
      registerMailHeaderItem()
      registerMailDebugInfo()
      registerMailWebclientComposeApi(router)
      registerFilesMailIntegration()
      void prefetchMailAccountsSubEntities()
    }
    registerComposePlugins()
    registerMessageViewerPlugins()
    registerMailCustomLabels()
    registerMailEmlFileViewExpand()
    registerAutoRefresh()
  },
  registerNewTab() {
    registerMessageViewerPlugins()
    registerMailEmlFileViewExpand()
  },
  registerNewItems: registerMailNewItem,
  queryResponseIsStale(module, method) {
    if (!isFolderCountsMethod(module, method)) {
      return undefined
    }

    const generation = getFolderCountsGeneration()
    const pending = getPendingFolderCountChanges()
    return () => generation !== getFolderCountsGeneration() || pending > 0
  },
  openDebugReport,
  setupHeader() {
    if (isAppModuleConfigured('mail')) {
      useMailHeaderRegistration()
    }
  },
  appComponent: MailAppHost,
  layoutComponent: defineAsyncComponent(() => import('@/features/mail-compose/components/ComposeLayoutHost.vue')),
  disposeAppTabForTests: disposeMailUnseenCountForTests,
} satisfies DesktopModule
