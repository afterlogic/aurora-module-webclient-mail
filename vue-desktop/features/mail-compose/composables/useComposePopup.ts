import {
  computed,
  inject,
  onScopeDispose,
  provide,
  readonly,
  ref,
  watch,
  type ComputedRef,
  type InjectionKey,
  type Ref,
} from 'vue'
import { useRoute } from 'vue-router'

import { t } from '@/commons/i18n/i18n'
import { registerPopupUnsavedChangesSource } from '@/commons/utils/unsavedChangesRegistry'
import { getMailComposeHash, getMailComposePath } from '@/features/mail-compose/config/hashModuleNames'
import { buildMailComposeDraftHash, buildMailComposeHash } from '../utils/buildComposeLinks'
import { useComposeLifecycleStore } from '@/features/mail-compose/stores/composeLifecycle.store'
import { useComposePopupStore } from '@/features/mail-compose/stores/composePopup.store'
import { useMailAccounts } from '@/features/mail/composables/useMailAccounts'

import { ComposeRouteType } from '../config/replyTypes'
import {
  buildComposeNewTabTransferData,
  clearComposedMessageForNewTab,
  storeComposedMessageForNewTab,
} from '../utils/composeNewTabTransfer'
import { buildComposeNewTabUrl } from '../utils/isComposeNewTab'
import { useComposeForm } from './useComposeForm'
import { useComposeLifecycle } from './useComposeLifecycle'
import { useComposeMessageMeta } from './useComposeMessageMeta'
import { useComposeRoute } from './useComposeRoute'
import { useComposeOpenPgp } from './useComposeOpenPgp'
import { useComposeSendSave } from './useComposeSendSave'

export const composePopupMinimized = ref(false)

export interface ComposePopupApi {
  minimized: Readonly<Ref<boolean>>
  minimizedTitle: ComputedRef<string>
  minimize: () => void
  maximize: () => void
  cancelPopup: () => void
  openInNewTab: () => void
}

const COMPOSE_POPUP_KEY: InjectionKey<ComposePopupApi> = Symbol('composePopup')

let activeComposePopup: ComposePopupApi | null = null

export function provideComposePopup(): ComposePopupApi {
  const route = useRoute()
  const composePopupStore = useComposePopupStore()
  const lifecycleStore = useComposeLifecycleStore()
  const composeForm = useComposeForm()
  const { hasUnsavedChanges } = useComposeLifecycle()
  const { draftInfo, inReplyTo, references, isLoadingMessage } = useComposeMessageMeta()
  const { draftUid, draftFolder, templateUid, templateFolderFullName, saving, sending } =
    useComposeSendSave()
  const openPgp = useComposeOpenPgp()
  const { accountId, composeRoute } = useComposeRoute()
  const { accounts } = useMailAccounts()

  const minimizedTitle = computed(
    () => composeForm.state.subject.trim() || t('MAILWEBCLIENT/HEADING_MINIMIZED_NEW_MESSAGE'),
  )

  function minimize(): void {
    // Keep reactive form state aligned with the editor before hiding the panel.
    composeForm.state.body = composeForm.getBodyHtml()
    composePopupMinimized.value = true
  }

  function maximize(): void {
    composePopupMinimized.value = false
  }

  function cancelPopup(): void {
    if (hasUnsavedChanges()) {
      minimize()
      return
    }

    composePopupStore.close()
  }

  function buildComposeHashPath(): string {
    const composePath =
      composePopupStore.routePath !== '' ? composePopupStore.routePath : route.path

    if (composePath.startsWith(getMailComposePath())) {
      return `#${composePath}`
    }

    return getMailComposeHash()
  }

  function preventBackspace(event: KeyboardEvent): void {
    const target = event.target
    const isBackspace = event.key === 'Backspace'
    const isInput =
      target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement
    const isEditableDiv =
      target instanceof HTMLElement &&
      target.tagName === 'DIV' &&
      target.getAttribute('contenteditable') === 'true'

    if (isBackspace && !isInput && !isEditableDiv) {
      event.preventDefault()
      event.stopPropagation()
    }
  }

  function preventBackspaceOn(): void {
    document.addEventListener('keydown', preventBackspace, true)
  }

  function preventBackspaceOff(): void {
    document.removeEventListener('keydown', preventBackspace, true)
  }

  watch(
    () => composePopupMinimized.value,
    (minimized) => {
      if (minimized) {
        preventBackspaceOff()
      } else {
        preventBackspaceOn()
      }
    },
    { immediate: true },
  )

  function openInNewTab(): void {
    if (saving.value || sending.value || isLoadingMessage.value) {
      return
    }

    const isChanged = lifecycleStore.isChanged()
    const routeType = composeRoute.value.routeType
    const needsTransfer =
      isChanged || routeType === ComposeRouteType.Data || routeType === ComposeRouteType.Attachments
    const resolvedAccountId = composeForm.selectedSender.value?.accountId ?? accountId.value ?? 0
    const account = accounts.value.find((entry) => entry.AccountID === resolvedAccountId)
    const winName = `id${Math.random().toString()}`
    let targetHash = buildComposeHashPath()

    if (needsTransfer) {
      targetHash = account
        ? buildMailComposeHash(account.AccountID, account.Email)
        : getMailComposeHash()
      const transferData = buildComposeNewTabTransferData({
        accountId: resolvedAccountId,
        selectedSender: composeForm.selectedSender.value,
        selectedSenderId: composeForm.state.selectedSenderId,
        state: composeForm.state,
        bodyHtml: composeForm.getBodyHtml(),
        plainTextMode: !composeForm.isHtmlMode(),
        attachments: composeForm.attachments.value,
        draftInfo: draftInfo.value,
        draftUid: draftUid.value,
        draftFolder: draftFolder.value,
        templateUid: templateUid.value,
        templateFolderName: templateFolderFullName.value,
        inReplyTo: inReplyTo.value,
        references: references.value,
        openPgp: openPgp.getOpenPgpTransferState(),
        focusedField: composeForm.focusedField.value || '',
        isChanged,
      })

      storeComposedMessageForNewTab(winName, transferData)
    } else if (account) {
      const savedUid = draftUid.value || templateUid.value
      const savedFolder = draftUid.value ? draftFolder.value : templateFolderFullName.value
      if (savedUid && savedFolder) {
        targetHash = buildMailComposeDraftHash(account.AccountID, account.Email, savedFolder, savedUid)
      }
    }

    const openedWindow = window.open(buildComposeNewTabUrl(targetHash), winName)
    if (!openedWindow) {
      if (needsTransfer) {
        clearComposedMessageForNewTab(winName)
      }
      return
    }

    composePopupStore.close()
    openedWindow.focus()
  }

  const unregisterPopupUnsavedSource = registerPopupUnsavedChangesSource('mail-compose', {
    hasUnsavedChanges: () => lifecycleStore.hasUnsavedChanges(),
    reveal: () => {
      if (composePopupMinimized.value) {
        maximize()
      }
    },
  })

  onScopeDispose(() => {
    unregisterPopupUnsavedSource()
    composePopupMinimized.value = false
    preventBackspaceOff()
  })

  const popupApi: ComposePopupApi = {
    minimized: readonly(composePopupMinimized),
    minimizedTitle,
    minimize,
    maximize,
    cancelPopup,
    openInNewTab,
  }

  provide(COMPOSE_POPUP_KEY, popupApi)
  activeComposePopup = popupApi

  return popupApi
}

export function useComposePopup(): ComposePopupApi {
  const popup = inject(COMPOSE_POPUP_KEY, activeComposePopup)

  if (!popup) {
    throw new Error('useComposePopup must be used within ComposeView popup mode')
  }

  return popup
}
