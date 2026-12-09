import { computed, onUnmounted, ref, watch, type ComputedRef, type Ref } from 'vue'

import type { SettingsTabLifecycle } from '@/features/settings/types/settingsTab'
import {
  registerSettingsTabSectionLifecycle,
  unregisterSettingsTabSectionLifecycle,
} from '@/features/settings/utils/settingsTabSectionLifecycleRegistry'

const MAIL_ACCOUNTS_TAB_NAME = 'mail-accounts'

export function useMailAccountsSectionLifecycleBridge(sectionId: ComputedRef<string>) {
  const activeLifecycle = ref<SettingsTabLifecycle | null>(null)

  function registerLifecycle(lifecycle: SettingsTabLifecycle): void {
    activeLifecycle.value = lifecycle
    registerSettingsTabSectionLifecycle(
      MAIL_ACCOUNTS_TAB_NAME,
      sectionId.value,
      lifecycle,
    )
    lifecycle.onShow?.()
  }

  watch(sectionId, (nextId, previousId) => {
    if (previousId) {
      unregisterSettingsTabSectionLifecycle(MAIL_ACCOUNTS_TAB_NAME, previousId)
    }

    if (activeLifecycle.value) {
      registerSettingsTabSectionLifecycle(MAIL_ACCOUNTS_TAB_NAME, nextId, activeLifecycle.value)
      activeLifecycle.value.onShow?.()
    }
  })

  onUnmounted(() => {
    unregisterSettingsTabSectionLifecycle(MAIL_ACCOUNTS_TAB_NAME, sectionId.value)
  })

  return { registerLifecycle }
}

export function useMailAccountsNavigationGuard(
  canNavigate: () => Promise<boolean>,
): {
  guardNavigation: <T>(action: () => Promise<T>) => Promise<T | undefined>
} {
  async function guardNavigation<T>(action: () => Promise<T>): Promise<T | undefined> {
    if (!(await canNavigate())) {
      return undefined
    }

    return action()
  }

  return { guardNavigation }
}
