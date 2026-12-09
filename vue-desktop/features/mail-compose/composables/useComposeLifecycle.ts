import { computed, inject, onScopeDispose, provide, ref, watch, type ComputedRef, type InjectionKey } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'

import { setScreenUnsavedChangesSource } from '@/commons/utils/unsavedChangesRegistry'

import { getMailComposePath } from '../config/hashModuleNames'
import { useComposeLifecycleStore } from '../stores/composeLifecycle.store'
import { useComposePopupStore } from '../stores/composePopup.store'
import { registerSessionTimeoutSilentSave } from '@/commons/utils/sessionTimeoutSilentSave'
import { isComposeNewTab } from '../utils/isComposeNewTab'
import { isComposePopupMode } from '../utils/isComposePopupMode'
import { useComposeAutosave } from './useComposeAutosave'
import { composePopupMinimized } from './useComposePopup'
import { useComposeForm } from './useComposeForm'
import { provideComposeSendSave } from './useComposeSendSave'
import { useComposeUnsavedChanges } from './useComposeUnsavedChanges'

interface ComposeLifecycleApi {
  hasUnsavedChanges: () => boolean
  saveAndCloseTooltipKey: ComputedRef<string>
  saveAndClose: () => Promise<void>
}

const COMPOSE_LIFECYCLE_KEY: InjectionKey<ComposeLifecycleApi> = Symbol('composeLifecycle')

let activeComposeLifecycle: ComposeLifecycleApi | null = null

export function provideComposeLifecycle(): ComposeLifecycleApi {
  const router = useRouter()
  const lifecycleStore = useComposeLifecycleStore()
  const composeForm = useComposeForm()
  let commitChanges: () => void = () => {}

  const sendSave = provideComposeSendSave({
    onCommit: () => {
      commitChanges()
    },
  })

  const unsavedChanges = useComposeUnsavedChanges({
    getState: () => composeForm.state,
    getAttachments: () => composeForm.attachments.value,
    getBodyHtml: () => composeForm.getBodyHtml(),
    isEnableSaving: () => sendSave.isEnableSaving.value,
  })

  commitChanges = unsavedChanges.commit

  const popupMinimized = isComposeNewTab() ? null : composePopupMinimized
  const isVisible = ref(true)
  const routeLeaveHandled = ref(false)
  const hideSaveHandled = ref(false)

  watch(
    () => popupMinimized?.value ?? false,
    (minimized) => {
      isVisible.value = !minimized
    },
    { immediate: true },
  )

  async function autosaveDraft(waitResponse = true): Promise<void> {
    if (
      !sendSave.draftFolderIsAvailable.value ||
      sendSave.sending.value ||
      sendSave.saving.value ||
      !unsavedChanges.isChanged()
    ) {
      return
    }

    await sendSave.saveMessage({
      autosave: true,
      waitResponse,
      showReport: false,
    })
  }

  async function silentSaveOnHide(waitResponse: boolean): Promise<void> {
    if (hideSaveHandled.value || lifecycleStore.skipSilentSaveOnHide) {
      return
    }

    if (isComposePopupMode()) {
      return
    }

    if (!unsavedChanges.hasUnsavedChanges()) {
      return
    }

    hideSaveHandled.value = true
    await autosaveDraft(waitResponse)
  }

  lifecycleStore.register({
    isChanged: unsavedChanges.isChanged,
    hasUnsavedChanges: unsavedChanges.hasUnsavedChanges,
    isEnableSaving: () => sendSave.isEnableSaving.value,
    commit: unsavedChanges.commit,
    autosaveDraft,
    getDraftUid: () => sendSave.draftUid.value,
    getDraftFolder: () => sendSave.draftFolder.value,
  })

  const composeUnsavedSource = {
    hasUnsavedChanges: () => lifecycleStore.hasUnsavedChanges(),
  }

  let unregisterScreenUnsavedSource: (() => void) | null = null

  function syncScreenUnsavedRegistration(): void {
    unregisterScreenUnsavedSource?.()
    unregisterScreenUnsavedSource = null

    if (isComposeNewTab() || useComposePopupStore().isOpen) {
      return
    }

    setScreenUnsavedChangesSource(composeUnsavedSource)
    unregisterScreenUnsavedSource = () => setScreenUnsavedChangesSource(null)
  }

  const popupStore = useComposePopupStore()
  const stopScreenUnsavedRegistrationWatch = watch(
    () => popupStore.isOpen,
    () => {
      syncScreenUnsavedRegistration()
    },
    { immediate: true },
  )

  watch(
    () => lifecycleStore.ignoreHasUnsavedChanges,
    (value) => {
      unsavedChanges.setIgnoreHasUnsavedChanges(value)
    },
    { immediate: true },
  )

  useComposeAutosave({
    isVisible,
    isChanged: unsavedChanges.isChanged,
    autosaveDraft: () => autosaveDraft(true),
    canAutosave: () =>
      sendSave.draftFolderIsAvailable.value &&
      !sendSave.sending.value &&
      !sendSave.saving.value,
  })

  const unregisterSessionTimeout = registerSessionTimeoutSilentSave(() =>
    autosaveDraft(false),
  )

  onBeforeRouteLeave(async (to) => {
    isVisible.value = false

    if (to.path.startsWith(getMailComposePath())) {
      return true
    }

    routeLeaveHandled.value = true
    await silentSaveOnHide(true)

    return true
  })

  let removePageHideListener: (() => void) | null = null

  if (isComposeNewTab()) {
    const onPageHide = (): void => {
      void silentSaveOnHide(false)
    }

    window.addEventListener('pagehide', onPageHide)
    removePageHideListener = () => {
      window.removeEventListener('pagehide', onPageHide)
    }
  }

  onScopeDispose(() => {
    isVisible.value = false
    unregisterSessionTimeout()
    stopScreenUnsavedRegistrationWatch()
    unregisterScreenUnsavedSource?.()
    removePageHideListener?.()

    if (!routeLeaveHandled.value) {
      void silentSaveOnHide(false)
    }

    lifecycleStore.unregister()
  })

  unsavedChanges.commit()

  const saveAndCloseTooltipKey = computed(() =>
    sendSave.draftFolderIsAvailable.value && unsavedChanges.hasUnsavedChanges()
      ? 'MAILWEBCLIENT/ACTION_SAVE_CLOSE'
      : 'MAILWEBCLIENT/ACTION_CLOSE',
  )

  async function saveAndClose(): Promise<void> {
    if (unsavedChanges.hasUnsavedChanges()) {
      await sendSave.saveMessage()
    }

    if (isComposePopupMode()) {
      useComposePopupStore().close()
      return
    }

    await router.push(sendSave.getMailListPath())
  }

  const lifecycleApi: ComposeLifecycleApi = {
    hasUnsavedChanges: unsavedChanges.hasUnsavedChanges,
    saveAndCloseTooltipKey,
    saveAndClose,
  }

  provide(COMPOSE_LIFECYCLE_KEY, lifecycleApi)
  activeComposeLifecycle = lifecycleApi

  return lifecycleApi
}

export function useComposeLifecycle(): ComposeLifecycleApi {
  const lifecycle = inject(COMPOSE_LIFECYCLE_KEY, activeComposeLifecycle)

  if (!lifecycle) {
    throw new Error('useComposeLifecycle must be used within ComposeView')
  }

  return lifecycle
}
