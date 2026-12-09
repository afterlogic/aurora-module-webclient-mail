<script setup lang="ts">
import { onMounted, watch } from 'vue'

import AppDatePicker from '@/commons/components/AppDatePicker.vue'
import { t } from '@/commons/i18n/i18n'

import { useAccountAutoresponderSettingsForm } from '../../../composables/useAccountAutoresponderSettingsForm'

const props = defineProps<{ accountId: number }>()
const emit = defineEmits<{
  registerLifecycle: [
    lifecycle: { hasUnsavedChanges: () => boolean; revert: () => void; onShow: () => void },
  ]
}>()

const {
  enable,
  scheduled,
  startDate,
  endDate,
  subject,
  message,
  allowScheduledAutoresponder,
  isSaving,
  isLoading,
  isLoadError,
  populate,
  hasUnsavedChanges,
  save,
  refetch,
} = useAccountAutoresponderSettingsForm(() => props.accountId)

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
</script>

<template>
  <div class="fields" data-test-id="settings-mail-autoresponder">
    <span v-if="isLoading" class="list_notification">
      <span class="description">{{ t('COREWEBCLIENT/INFO_LOADING') }}</span>
    </span>
    <span v-else-if="isLoadError" class="list_notification">
      <span class="description">{{ t('COREWEBCLIENT/ERROR_UNKNOWN') }}</span>
    </span>
    <template v-else>
      <div class="fieldset">
        <div>
          <div class="row enable">
            <div>
              <label class="custom_checkbox" :class="{ checked: enable }">
                <span class="icon"></span>
                <input id="enable_ar" v-model="enable" type="checkbox" />
              </label>
              <label for="enable_ar">{{ t('MAILWEBCLIENT/LABEL_ENABLE_AUTORESPONDER') }}</label>
            </div>
          </div>
          <div v-if="allowScheduledAutoresponder" class="row scheduled">
            <div class="label">
              <label class="custom_checkbox" :class="{ checked: scheduled, disabled: !enable }">
                <span class="icon"></span>
                <input id="scheduled_ar" v-model="scheduled" type="checkbox" :disabled="!enable" />
              </label>
              <label for="scheduled_ar" :class="{ disabled: !enable }">
                {{ t('MAILWEBCLIENT/LABEL_SCHEDULED_AUTORESPONDER') }}
              </label>
            </div>
            <div class="value" style="display: inline-flex; align-items: center">
              <div class="start_date">
                <AppDatePicker
                  v-model="startDate"
                  input-variant="plain"
                  readonly
                  :show-trigger="false"
                  :disabled="!(enable && scheduled)"
                />
              </div>
              <div style="width: 3em; text-align: center">&mdash;</div>
              <div class="end_date">
                <AppDatePicker
                  v-model="endDate"
                  input-variant="plain"
                  readonly
                  :show-trigger="false"
                  :disabled="!(enable && scheduled)"
                />
              </div>
            </div>
          </div>
          <div class="row subject" :class="{ disabled: !enable }">
            <span class="label">{{ t('MAILWEBCLIENT/LABEL_SUBJECT') }}</span>
            <input
              v-model="subject"
              class="value input"
              data-test-id="settings-mail-autoresponder-subject"
              spellcheck="false"
              type="text"
              :disabled="!enable"
            />
          </div>
          <div class="row message" :class="{ disabled: !enable }">
            <span class="label">{{ t('MAILWEBCLIENT/LABEL_MESSAGE') }}</span>
            <textarea
              v-model="message"
              class="input"
              data-test-id="settings-mail-autoresponder-message"
              :disabled="!enable"
            ></textarea>
          </div>
        </div>
      </div>
      <div class="buttons">
        <span
          v-if="!isSaving"
          class="button"
          data-test-id="settings-mail-autoresponder-save"
          @click="save()"
          >{{ t('COREWEBCLIENT/ACTION_SAVE') }}</span
        >
        <span v-else class="button">{{ t('COREWEBCLIENT/ACTION_SAVE_IN_PROGRESS') }}</span>
      </div>
    </template>
  </div>
</template>
