import type { Router } from 'vue-router'

import { getMailPath } from '@/features/mail/config/hashModuleNames'

import { useComposeLifecycleStore } from '../stores/composeLifecycle.store'
import { useComposePopupStore } from '../stores/composePopup.store'

function isMailModulePath(path: string): boolean {
  return path === getMailPath() || path.startsWith(`${getMailPath()}/`)
}

export function registerComposeLeaveGuard(router: Router): void {
  router.beforeEach(async (to, from) => {
    if (!isMailModulePath(from.path) || isMailModulePath(to.path)) {
      return true
    }

    const lifecycleStore = useComposeLifecycleStore()
    const popupStore = useComposePopupStore()

    if (!popupStore.isOpen || !lifecycleStore.isVisible) {
      return true
    }

    if (lifecycleStore.skipSilentSaveOnHide || !lifecycleStore.hasUnsavedChanges()) {
      return true
    }

    await lifecycleStore.autosaveDraft(true)

    return true
  })
}
