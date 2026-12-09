<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { onUnmounted, watch } from 'vue'

import { useComposeLifecycleStore } from '../stores/composeLifecycle.store'
import { useComposePopupStore } from '../stores/composePopup.store'
import { provideComposeForm } from '../composables/useComposeForm'
import { provideComposeLifecycle } from '../composables/useComposeLifecycle'
import { provideComposeOpenPgp } from '../composables/useComposeOpenPgp'
import { provideComposeScheduledSend } from '../composables/useComposeScheduledSend'
import { useComposeSendSave } from '../composables/useComposeSendSave'
import { provideComposeSelfDestruct } from '../composables/useComposeSelfDestruct'
import { useComposeMessageLoad } from '../composables/useComposeMessageLoad'
import { provideComposeMessageMeta } from '../composables/useComposeMessageMeta'
import { provideComposePopup } from '../composables/useComposePopup'
import { setComposeActiveBridge } from '../utils/composeActiveBridge'
import ComposePanels from './ComposePanels.vue'
import ComposePopup from './ComposePopup.vue'

const popupStore = useComposePopupStore()
const { isOpen } = storeToRefs(popupStore)
const lifecycleStore = useComposeLifecycleStore()

provideComposeMessageMeta()
const composeForm = provideComposeForm()
const openPgp = provideComposeOpenPgp()
provideComposeLifecycle()
const sendSave = useComposeSendSave()
const scheduledSend = provideComposeScheduledSend(sendSave)
const selfDestruct = provideComposeSelfDestruct()
useComposeMessageLoad(composeForm)
provideComposePopup()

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

watch(
  () => openPgp.disableAutosave.value,
  (disabled) => {
    lifecycleStore.setDisableAutosave(disabled)
  },
  { immediate: true },
)
</script>

<template>
  <Teleport defer to="#auroraContent .popups">
    <ComposePopup v-if="isOpen">
      <ComposePanels />
    </ComposePopup>
  </Teleport>
</template>

<script lang="ts">
export default {
  name: 'ComposePopupHost',
}
</script>
