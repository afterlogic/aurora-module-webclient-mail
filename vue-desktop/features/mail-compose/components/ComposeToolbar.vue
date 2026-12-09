<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'

import { t } from '@/commons/i18n/i18n'
import { useSettingsStore } from '@/commons/store'
import { getMailPath } from '@/features/mail/config/hashModuleNames'

import ComposeImportanceDropdown from './ComposeImportanceDropdown.vue'
import ComposeOpenPgpToolbar from './ComposeOpenPgpToolbar.vue'
import ComposePopupButtons from './ComposePopupButtons.vue'
import ComposeSendButton from './ComposeSendButton.vue'
import ComposeSensitivityDropdown from './ComposeSensitivityDropdown.vue'
import { useComposeForm } from '../composables/useComposeForm'
import { useComposeLifecycle } from '../composables/useComposeLifecycle'
import { useComposeSendSave } from '../composables/useComposeSendSave'
import {
  sortComposeToolbarItemIds,
  type ComposeToolbarItemId,
} from '../config/composeToolbarOrder'
import {
  formatComposeActionTooltip,
  getComposeSaveHotkeyLabel,
} from '../utils/composeHotkeyLabel'
import { isComposeNewTab } from '../utils/isComposeNewTab'

const router = useRouter()
const settingsStore = useSettingsStore()
const { state } = useComposeForm()
const { saveAndCloseTooltipKey } = useComposeLifecycle()
const {
  saving,
  canSave,
  canSaveTemplate,
  draftFolderIsAvailable,
  templateFolderIsAvailable,
  saveMessage,
  saveTemplateMessage,
} = useComposeSendSave()

const showPopupButtons = !isComposeNewTab()
const saveAndCloseTooltip = computed(() => t(saveAndCloseTooltipKey.value))
const saveTooltip = computed(() =>
  formatComposeActionTooltip(t('MAILWEBCLIENT/ACTION_SAVE'), getComposeSaveHotkeyLabel()),
)

const orderedToolbarItemIds = computed(() => {
  const items: { id: ComposeToolbarItemId; visible: boolean }[] = [
    // Legacy registers back with bOnlyMobile: true (hidden on desktop compose toolbar).
    { id: 'back', visible: settingsStore.isMobileView() },
    { id: 'send', visible: true },
    { id: 'save', visible: draftFolderIsAvailable.value },
    { id: 'save-template', visible: templateFolderIsAvailable.value },
    { id: 'importance', visible: true },
    { id: 'MailSensitivity', visible: true },
    { id: 'OpenPgp', visible: true },
    { id: 'confirmation', visible: true },
  ]

  return sortComposeToolbarItemIds(
    items.filter((item) => item.visible),
    settingsStore.composeToolbarSettings.composeToolbarOrder,
  ).map((item) => item.id)
})

async function navigateBack(): Promise<void> {
  await router.push(getMailPath())
}

function onSaveClick(): void {
  void saveMessage()
}

function onSaveTemplateClick(): void {
  void saveTemplateMessage()
}
</script>

<template>
  <div class="toolbar">
    <span class="content">
      <ComposePopupButtons
        v-if="showPopupButtons"
        :save-and-close-tooltip="saveAndCloseTooltip"
      />

      <template v-for="itemId in orderedToolbarItemIds" :key="itemId">
        <span
          v-if="itemId === 'back'"
          class="item back"
          data-test-id="mail-compose-back"
          @click="navigateBack"
        >
          <span class="icon"></span>
          <span class="text">{{ t('COREWEBCLIENT/ACTION_BACK') }}</span>
        </span>

        <ComposeSendButton v-else-if="itemId === 'send'" />

        <span
          v-else-if="itemId === 'save'"
          class="item save"
          :class="{ compose_shell_disabled: !canSave || saving }"
          :title="saveTooltip"
          data-test-id="mail-compose-save"
          @click.prevent="onSaveClick"
        >
          <span class="icon"></span>
          <span class="text">{{ t('MAILWEBCLIENT/ACTION_SAVE') }}</span>
        </span>

        <span
          v-else-if="itemId === 'save-template'"
          class="item save save_template"
          :class="{ compose_shell_disabled: !canSaveTemplate || saving }"
          :title="t('MAILWEBCLIENT/ACTION_SAVE_TEMPLATE')"
          @click.prevent="onSaveTemplateClick"
        >
          <span class="icon"></span>
          <span class="text">{{ t('MAILWEBCLIENT/ACTION_SAVE_TEMPLATE') }}</span>
        </span>

        <ComposeImportanceDropdown v-else-if="itemId === 'importance'" />

        <ComposeSensitivityDropdown v-else-if="itemId === 'MailSensitivity'" />

        <ComposeOpenPgpToolbar v-else-if="itemId === 'OpenPgp'" />

        <label
          v-else-if="itemId === 'confirmation'"
          class="item confirmation"
        >
          <span
            class="custom_checkbox"
            :class="{ checked: state.sendReadingConfirmation }"
          >
            <span class="icon"></span>
            <input
              v-model="state.sendReadingConfirmation"
              type="checkbox"
            />
          </span>
          <span class="text">{{ t('MAILWEBCLIENT/LABEL_READING_CONFIRMATION') }}</span>
        </label>
      </template>
    </span>
  </div>
</template>

<script lang="ts">
export default {
  name: 'ComposeToolbar',
}
</script>

<style scoped>
.compose_shell_disabled {
  cursor: default;
  opacity: 0.55;
  pointer-events: none;
}
</style>
