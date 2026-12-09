import { defineStore } from 'pinia'
import { ref } from 'vue'

export interface ComposeLifecycleHandlers {
  isChanged: () => boolean
  hasUnsavedChanges: () => boolean
  isEnableSaving: () => boolean
  commit: () => void
  autosaveDraft: (waitResponse?: boolean) => Promise<void>
  getDraftUid: () => string
  getDraftFolder: () => string
}

export const useComposeLifecycleStore = defineStore('composeLifecycle', () => {
  const handlers = ref<ComposeLifecycleHandlers | null>(null)
  const isVisible = ref(false)
  const ignoreHasUnsavedChanges = ref(false)
  const disableAutosave = ref(false)
  const skipSilentSaveOnHide = ref(false)

  function register(nextHandlers: ComposeLifecycleHandlers): void {
    handlers.value = nextHandlers
    isVisible.value = true
  }

  function unregister(): void {
    handlers.value = null
    isVisible.value = false
    ignoreHasUnsavedChanges.value = false
    disableAutosave.value = false
    skipSilentSaveOnHide.value = false
  }

  function setSkipSilentSaveOnHide(value: boolean): void {
    skipSilentSaveOnHide.value = value
  }

  function setIgnoreHasUnsavedChanges(value: boolean): void {
    ignoreHasUnsavedChanges.value = value
  }

  function setDisableAutosave(value: boolean): void {
    disableAutosave.value = value
  }

  function isChanged(): boolean {
    return handlers.value?.isChanged() ?? false
  }

  function hasUnsavedChanges(): boolean {
    if (ignoreHasUnsavedChanges.value) {
      return false
    }

    return handlers.value?.hasUnsavedChanges() ?? false
  }

  function isEnableSaving(): boolean {
    return handlers.value?.isEnableSaving() ?? false
  }

  function commit(): void {
    handlers.value?.commit()
  }

  async function autosaveDraft(waitResponse = true): Promise<void> {
    await handlers.value?.autosaveDraft(waitResponse)
  }

  function getDraftUid(): string {
    return handlers.value?.getDraftUid() ?? ''
  }

  function getDraftFolder(): string {
    return handlers.value?.getDraftFolder() ?? ''
  }

  return {
    handlers,
    isVisible,
    ignoreHasUnsavedChanges,
    disableAutosave,
    skipSilentSaveOnHide,
    register,
    unregister,
    setIgnoreHasUnsavedChanges,
    setDisableAutosave,
    setSkipSilentSaveOnHide,
    isChanged,
    hasUnsavedChanges,
    isEnableSaving,
    commit,
    autosaveDraft,
    getDraftUid,
    getDraftFolder,
  }
})
