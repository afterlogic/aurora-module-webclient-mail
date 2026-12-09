<script setup lang="ts">
import { computed, ref } from 'vue'

import { t } from '@/commons/i18n/i18n'

import { useComposeHotkeys } from '../composables/useComposeHotkeys'
import { useComposeLifecycle } from '../composables/useComposeLifecycle'
import { useComposePopup } from '../composables/useComposePopup'
import { useComposeSendSave } from '../composables/useComposeSendSave'
import { handleComposePopupEscape } from '../utils/composeEscapeHandler'
import { useSettingsStore } from '@/commons/store'
import { useComposeForm } from '../composables/useComposeForm'
const { saveAndCloseTooltipKey } = useComposeLifecycle()
const { minimized, minimizedTitle, minimize, maximize, cancelPopup } = useComposePopup()
const { saveAndClose } = useComposeLifecycle()
const { canSave, canSend, saveMessage, sendMessage } = useComposeSendSave()
const { hasEditorOpenedPopup, closeEditorPopups } = useComposeForm()
const settingsStore = useSettingsStore()

const rootRef = ref<HTMLElement | null>(null)

const saveAndCloseTooltip = computed(() => t(saveAndCloseTooltipKey.value))

const popupClass = computed(() => ({
  compose_popup: true,
  popup: true,
  visible: true,
  minimized: minimized.value,
}))

function onSaveAndCloseClick(): void {
  void saveAndClose()
}

function onCloseClick(): void {
  cancelPopup()
}

useComposeHotkeys({
  rootRef,
  isActive: () => !minimized.value,
  allowQuickSendOnCompose: () => settingsStore.composeToolbarSettings.allowQuickSendOnCompose,
  canSave: () => canSave.value,
  canSend: () => canSend.value,
  onSave: () => {
    void saveMessage()
  },
  onSend: () => {
    void sendMessage()
  },
  onEscape: () => {
    handleComposePopupEscape(
      {
        hasEditorOpenedPopup,
        closeEditorPopups,
      },
      minimize,
    )
  },
})
</script>

<template>
  <div ref="rootRef" :class="popupClass">
    <div
      v-if="!minimized"
      class="mask"
      @click.prevent="minimize"
    />

    <div
      v-show="!minimized"
      class="popup_panel"
    >
      <span class="close" data-test-id="mail-compose-close" @click.prevent="onCloseClick" />
      <slot />
    </div>

    <span v-if="!minimized" class="helper" />

    <div v-if="minimized" class="minimized_compose">
      <div class="toolbar" @click="maximize">
        <span class="content">
          <span class="item minimized_title">
            <span class="text">{{ minimizedTitle }}</span>
          </span>

          <span
            v-tooltip="'MAILWEBCLIENT/ACTION_MAXIMIZE'"
            class="item maximize"
            @click.stop.prevent="maximize"
          >
            <span class="icon" />
          </span>

          <span
            class="item save_and_close"
            data-test-id="mail-compose-save-and-close"
            :title="saveAndCloseTooltip"
            @click.stop.prevent="onSaveAndCloseClick"
          >
            <span class="icon" />
          </span>
        </span>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
export default {
  name: 'ComposePopup',
}
</script>
