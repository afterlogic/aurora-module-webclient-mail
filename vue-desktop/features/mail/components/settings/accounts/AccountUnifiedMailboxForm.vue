<script setup lang="ts">
import { onMounted, watch } from 'vue'

import { t } from '@/commons/i18n/i18n'

import { useAccountUnifiedMailboxForm } from '../../../composables/useAccountUnifiedMailboxForm'

const props = defineProps<{ accountId: number }>()

const emit = defineEmits<{
  registerLifecycle: [
    lifecycle: {
      hasUnsavedChanges: () => boolean
      revert: () => void
      onShow: () => void
    },
  ]
}>()

const {
  includeInUnifiedMailbox,
  showUnifiedMailboxLabel,
  unifiedMailboxLabelText,
  unifiedMailboxLabelColor,
  colors,
  isSaving,
  populate,
  hasUnsavedChanges,
  setColor,
  save,
} = useAccountUnifiedMailboxForm(() => props.accountId)

watch(() => props.accountId, emitLifecycle, { immediate: true })
onMounted(emitLifecycle)

function emitLifecycle(): void {
  emit('registerLifecycle', { hasUnsavedChanges, revert: populate, onShow: populate })
}
</script>

<template>
  <div class="fields">
    <div class="fieldset">
      <div class="row">
        <span class="value offset">
          <label class="custom_checkbox" :class="{ checked: includeInUnifiedMailbox }">
            <span class="icon"></span>
            <input id="includeInUnifiedMailbox" v-model="includeInUnifiedMailbox" type="checkbox" />
          </label> <label for="includeInUnifiedMailbox">
            {{ t('MAILWEBCLIENT/LABEL_ACCOUNT_INCLUDE_IN_UNIFIED_MAILBOX') }}
          </label>
        </span>
      </div>

      <div class="row" :class="{ disabled: !includeInUnifiedMailbox }">
        <span class="value offset">
          <label class="custom_checkbox" :class="{ checked: showUnifiedMailboxLabel }">
            <span class="icon"></span>
            <input
              id="showUnifiedMailboxLabel"
              v-model="showUnifiedMailboxLabel"
              type="checkbox"
              :disabled="!includeInUnifiedMailbox"
            />
          </label> <label for="showUnifiedMailboxLabel">
            {{ t('MAILWEBCLIENT/LABEL_ACCOUNT_SHOW_UNIFIED_MAILBOX_LABEL') }}
          </label>
        </span>
      </div>

      <div
        class="row"
        :class="{ disabled: !showUnifiedMailboxLabel || !includeInUnifiedMailbox }"
      >
        <span class="label">{{ t('MAILWEBCLIENT/LABEL_ACCOUNT_UNIFIED_MAILBOX_LABEL_TEXT') }}</span>
        <input
          v-model="unifiedMailboxLabelText"
          class="value input"
          spellcheck="false"
          type="text"
          maxlength="65"
          :disabled="!showUnifiedMailboxLabel || !includeInUnifiedMailbox"
        />
      </div>

      <div
        class="row"
        :class="{ disabled: !showUnifiedMailboxLabel || !includeInUnifiedMailbox }"
      >
        <span class="label">{{ t('MAILWEBCLIENT/LABEL_ACCOUNT_UNIFIED_MAILBOX_LABEL_COLOR') }}</span>
        <span class="colors">
          <span
            v-for="color in colors"
            :key="color"
            class="item color_pick"
            :class="{ selected: unifiedMailboxLabelColor === color }"
            :style="{ backgroundColor: color }"
            @click="setColor(color)"
          ></span>
        </span>
      </div>
    </div>

    <div class="buttons">
      <span v-if="!isSaving" class="button" @click="save()">
        {{ t('COREWEBCLIENT/ACTION_SAVE') }}
      </span>
      <span v-else class="button">{{ t('COREWEBCLIENT/ACTION_SAVE_IN_PROGRESS') }}</span>
    </div>
  </div>
</template>
