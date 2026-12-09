<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'

import { t } from '@/commons/i18n/i18n'

import { useAccountForwardSettingsForm } from '../../../composables/useAccountForwardSettingsForm'

const props = defineProps<{ accountId: number }>()
const emit = defineEmits<{
  registerLifecycle: [
    lifecycle: { hasUnsavedChanges: () => boolean; revert: () => void; onShow: () => void },
  ]
}>()

const emailInputRef = ref<HTMLInputElement | null>(null)

const {
  enable,
  keepcopy,
  email,
  isSaving,
  isLoading,
  isLoadError,
  populate,
  hasUnsavedChanges,
  save,
  refetch,
} = useAccountForwardSettingsForm(() => props.accountId)

watch(() => props.accountId, emitLifecycle, { immediate: true })
onMounted(emitLifecycle)

function emitLifecycle(): void {
  emit('registerLifecycle', {
    hasUnsavedChanges,
    revert: populate,
    onShow: () => {
      void refetch()
      populate()
    },
  })
}

function onSave(): void {
  void save(() => {
    emailInputRef.value?.focus()
  })
}
</script>

<template>
  <div class="fields" data-test-id="settings-mail-forward">
    <span v-if="isLoading" class="list_notification">
      <span class="description">{{ t('COREWEBCLIENT/INFO_LOADING') }}</span>
    </span>
    <span v-else-if="isLoadError" class="list_notification">
      <span class="description">{{ t('COREWEBCLIENT/ERROR_UNKNOWN') }}</span>
    </span>
    <template v-else>
      <div class="fieldset">
        <div class="row">
          <label class="custom_checkbox" :class="{ checked: enable }">
            <span class="icon"></span>
            <input id="enable_fwd" v-model="enable" type="checkbox" />
          </label>
          <label for="enable_fwd">{{ t('MAILWEBCLIENT/LABEL_ENABLE_FORWARD') }}</label>
        </div>
        <div class="row keepcopy">
          <div class="value">
            <label class="custom_checkbox" :class="{ checked: keepcopy, disabled: !enable }">
              <span class="icon"></span>
              <input id="forward_keepcopy" v-model="keepcopy" type="checkbox" :disabled="!enable" />
            </label>
            <label for="forward_keepcopy" :class="{ disabled: !enable }">
              {{ t('MAILWEBCLIENT/LABEL_FORWARD_KEEPCOPY') }}
            </label>
          </div>
        </div>
        <div class="row">
          <span class="label">{{ t('COREWEBCLIENT/LABEL_EMAIL') }}</span>
          <input
            ref="emailInputRef"
            v-model="email"
            class="value input"
            data-test-id="settings-mail-forward-email"
            spellcheck="false"
            type="text"
            :disabled="!enable"
          />
        </div>
      </div>
      <div class="buttons">
        <span v-if="!isSaving" class="button" data-test-id="settings-mail-forward-save" @click="onSave()">{{ t('COREWEBCLIENT/ACTION_SAVE') }}</span>
        <span v-else class="button">{{ t('COREWEBCLIENT/ACTION_SAVE_IN_PROGRESS') }}</span>
      </div>
    </template>
  </div>
</template>
