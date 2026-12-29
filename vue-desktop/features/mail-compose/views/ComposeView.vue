<script setup lang="ts">
import { onMounted, onUnmounted, watch } from 'vue'
import { useRouter } from 'vue-router'

import AppTooltip from '@/commons/components/AppTooltip.vue'
import ModalPortal from '@/commons/components/modals/ModalPortal.vue'
import ReportPanel from '@/commons/components/ReportPanel.vue'
import { t } from '@/commons/i18n/i18n'
import { useSettingsStore } from '@/commons/store'

import ComposePanels from '../components/ComposePanels.vue'
import { provideComposeForm } from '../composables/useComposeForm'
import { isComposeSaveKey } from '../composables/useComposeHotkeys'
import { provideComposeLifecycle } from '../composables/useComposeLifecycle'
import { provideComposeOpenPgp } from '../composables/useComposeOpenPgp'
import { provideComposeScheduledSend } from '../composables/useComposeScheduledSend'
import { useComposeSendSave } from '../composables/useComposeSendSave'
import { provideComposeSelfDestruct } from '../composables/useComposeSelfDestruct'
import { useComposeMessageLoad } from '../composables/useComposeMessageLoad'
import { provideComposeMessageMeta } from '../composables/useComposeMessageMeta'
import { useComposeNewTabRestore } from '../composables/useComposeNewTabRestore'
import { useComposeLifecycleStore } from '../stores/composeLifecycle.store'
import { setComposeActiveBridge } from '../utils/composeActiveBridge'
import { registerMailWebclientComposeApi } from '../utils/composePublicApi'
import { handleComposeNewTabEscape } from '../utils/composeEscapeHandler'
import { isComposeNewTab } from '../utils/isComposeNewTab'

provideComposeMessageMeta()
const composeForm = provideComposeForm()
const openPgp = provideComposeOpenPgp()
provideComposeLifecycle()
const sendSave = useComposeSendSave()
const scheduledSend = provideComposeScheduledSend(sendSave)
const selfDestruct = provideComposeSelfDestruct()

setComposeActiveBridge({
  getForm: () => composeForm,
  getOpenPgp: () => openPgp,
  getScheduledSend: () => scheduledSend,
  getSelfDestruct: () => selfDestruct,
  addUploadedAttachments: (files) => composeForm.addUploadedAttachments(files),
  uploadContactVCard: (params) => composeForm.uploadContactVCard(params),
  onContactVCardUpload: (result, fileName) =>
    composeForm.onContactVCardUpload(result, fileName),
})

onUnmounted(() => {
  setComposeActiveBridge(null)
})
useComposeMessageLoad(composeForm)
useComposeNewTabRestore(composeForm)

const lifecycleStore = useComposeLifecycleStore()
const router = useRouter()
const settingsStore = useSettingsStore()

registerMailWebclientComposeApi(router)

watch(
  () => openPgp.disableAutosave.value,
  (disabled) => {
    lifecycleStore.setDisableAutosave(disabled)
  },
  { immediate: true },
)

const { canSave, canSend, saveMessage, sendMessage } = useComposeSendSave()

function updateBrowserTitle(): void {
  const subject = composeForm.state.subject.trim()
  document.title = subject || t('MAILWEBCLIENT/HEADING_COMPOSE_BROWSER_TAB')
}

watch(() => composeForm.state.subject, updateBrowserTitle, { immediate: true })

function onDocumentKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    const target = event.target
    if (target instanceof HTMLInputElement && target.hasAttribute('data-compose-recipient-editing')) {
      return
    }

    if (target instanceof HTMLInputElement && target.type.toLowerCase() === 'file') {
      target.blur()
      return
    }

    if (!composeForm.hasEditorOpenedPopup()) {
      return
    }

    event.preventDefault()
    handleComposeNewTabEscape({
      hasEditorOpenedPopup: composeForm.hasEditorOpenedPopup,
      closeEditorPopups: composeForm.closeEditorPopups,
    })
    return
  }

  const isMac = navigator.platform.toUpperCase().includes('MAC')
  const modifierPressed = isMac ? event.metaKey : event.ctrlKey

  if (!modifierPressed || event.altKey || event.shiftKey) {
    return
  }

  if (isComposeSaveKey(event)) {
    event.preventDefault()

    if (canSave.value) {
      void saveMessage()
    }

    return
  }

  if (event.key === 'Enter') {
    if (!settingsStore.composeToolbarSettings.allowQuickSendOnCompose) {
      return
    }

    event.preventDefault()
    event.stopPropagation()

    if (canSend.value) {
      void sendMessage()
    }
  }
}

onMounted(() => {
  if (!isComposeNewTab()) {
    return
  }

  document.addEventListener('keydown', onDocumentKeydown, true)
})

onUnmounted(() => {
  document.removeEventListener('keydown', onDocumentKeydown, true)
})
</script>

<template>
  <ReportPanel />
  <AppTooltip />
  <div id="auroraContent">
    <div class="screens">
      <div class="screen MailComposeLayout">
        <ComposePanels />
      </div>
    </div>
    <div class="popups">
      <ModalPortal />
    </div>
  </div>
  <div id="pSevenHidden"></div>
</template>

<script lang="ts">
export default {
  name: 'ComposeView',
}
</script>
