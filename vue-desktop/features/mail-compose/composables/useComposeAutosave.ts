import { onScopeDispose, watch, type Ref } from 'vue'

import { useComposeLifecycleStore } from '../stores/composeLifecycle.store'
import { useSettingsStore } from '@/commons/store'

export interface ComposeAutosaveOptions {
  isVisible: Ref<boolean>
  isChanged: () => boolean
  autosaveDraft: () => Promise<void>
  canAutosave: () => boolean
}

export function useComposeAutosave(options: ComposeAutosaveOptions): void {
  const lifecycleStore = useComposeLifecycleStore()
  const settingsStore = useSettingsStore()

  let autosaveIntervalId: ReturnType<typeof setInterval> | null = null

  function clearAutosaveInterval(): void {
    if (autosaveIntervalId != null) {
      clearInterval(autosaveIntervalId)
      autosaveIntervalId = null
    }
  }

  function startAutosaveInterval(): void {
    clearAutosaveInterval()

    const intervalSeconds = settingsStore.composeLifecycleSettings.autoSaveIntervalSeconds

    if (intervalSeconds <= 0) {
      return
    }

    autosaveIntervalId = setInterval(() => {
      if (!options.isVisible.value) {
        return
      }

      if (!options.isChanged()) {
        return
      }

      void options.autosaveDraft()
    }, intervalSeconds * 1000)
  }

  watch(
    [
      () => settingsStore.composeLifecycleSettings.allowAutosaveInDrafts,
      () => settingsStore.composeLifecycleSettings.autoSaveIntervalSeconds,
      () => options.isVisible.value,
      () => lifecycleStore.disableAutosave,
      () => options.canAutosave(),
    ],
    () => {
      const allowAutosave =
        settingsStore.composeLifecycleSettings.allowAutosaveInDrafts &&
        settingsStore.composeLifecycleSettings.autoSaveIntervalSeconds > 0 &&
        options.isVisible.value &&
        !lifecycleStore.disableAutosave &&
        options.canAutosave()

      if (allowAutosave) {
        startAutosaveInterval()
        return
      }

      clearAutosaveInterval()
    },
    { immediate: true },
  )

  onScopeDispose(() => {
    clearAutosaveInterval()
  })
}
