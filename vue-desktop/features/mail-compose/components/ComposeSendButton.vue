<script setup lang="ts">
import { computed } from 'vue'

import { useDropdownExpand } from '@/commons/composables/useDropdownExpand'
import { t } from '@/commons/i18n/i18n'
import { useSettingsStore } from '@/commons/store'

import { useComposeSendSave } from '../composables/useComposeSendSave'
import { useComposeScheduledSend } from '../composables/useComposeScheduledSend'
import {
  formatComposeActionTooltip,
  getComposeSendHotkeyLabel,
} from '../utils/composeHotkeyLabel'
import { getComposeSendDropdownControllers } from '../utils/composePluginRegistry'

const settingsStore = useSettingsStore()
const { sending, canSend, isEnableSaving, sendMessage } = useComposeSendSave()
const scheduledSend = useComposeScheduledSend()
const { isExpanded, rootRef, setExpanded, toggleExpanded } = useDropdownExpand()

const sendTooltip = computed(() =>
  formatComposeActionTooltip(
    t('MAILWEBCLIENT/ACTION_SEND'),
    getComposeSendHotkeyLabel(settingsStore.composeToolbarSettings.allowQuickSendOnCompose),
  ),
)

const canScheduleSend = computed(
  () =>
    settingsStore.mailScheduledMessagesModuleSettings.isAvailable &&
    canSend.value &&
    isEnableSaving.value &&
    !scheduledSend.scheduling.value,
)

const sendDropdownControllers = computed(() =>
  getComposeSendDropdownControllers().filter((controller) => controller.isVisible()),
)

const dropdownEnabledState = computed(() => {
  const enabledById: Record<string, boolean> = {}

  for (const controller of getComposeSendDropdownControllers()) {
    if (!controller.isVisible()) {
      continue
    }

    if (controller.id === 'MailScheduledMessages') {
      enabledById[controller.id] = canScheduleSend.value
      continue
    }

    enabledById[controller.id] = controller.isEnabled()
  }

  return enabledById
})

const showSendDropdown = computed(() => sendDropdownControllers.value.length > 0)

const sendButtonStyle = computed(() =>
  showSendDropdown.value ? { paddingLeft: '0' } : undefined,
)

function toggleDropdown(event: MouseEvent): void {
  event.stopPropagation()
  toggleExpanded()
}

function onSendClick(): void {
  if (!canSend.value || sending.value) {
    return
  }

  void sendMessage()
}

function onDropdownItemClick(
  event: MouseEvent,
  controller: (typeof sendDropdownControllers.value)[number],
): void {
  event.stopPropagation()

  if (!dropdownEnabledState.value[controller.id]) {
    return
  }

  setExpanded(false)
  void controller.onClick()
}
</script>

<template>
  <span
    ref="rootRef"
    class="group buttons buttons_send_group"
    :class="{ expand: isExpanded }"
  >
    <span class="item" :style="sendButtonStyle">
      <span
        class="button"
        :class="{ compose_shell_disabled: !canSend || sending }"
        :title="sendTooltip"
        data-test-id="mail-compose-send"
        @click.prevent="onSendClick"
      >
        <span class="text">{{ t('MAILWEBCLIENT/ACTION_SEND') }}</span>
      </span>
    </span>

    <template v-if="showSendDropdown">
      <span class="item control buttons_send_arrow" @click.stop="toggleDropdown">
        <span class="button">
          <span class="icon arrow" style="display: block"></span>
        </span>
      </span>

      <span class="dropdown button_dropdown">
        <span class="dropdown_helper">
          <span class="dropdown_content">
            <span
              v-for="controller in sendDropdownControllers"
              :key="controller.id"
              class="item"
              :class="{ disabled: !dropdownEnabledState[controller.id] }"
              @click="onDropdownItemClick($event, controller)"
            >
              {{ t(controller.labelKey) }}
            </span>
          </span>
        </span>
      </span>
    </template>
  </span>
</template>

<script lang="ts">
export default {
  name: 'ComposeSendButton',
}
</script>

<style scoped>
.compose_shell_disabled {
  cursor: default;
  opacity: 0.55;
  pointer-events: none;
}
</style>
