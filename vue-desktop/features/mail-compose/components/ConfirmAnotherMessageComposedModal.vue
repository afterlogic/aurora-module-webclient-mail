<script setup lang="ts">
import { onMounted } from 'vue'

import { useModalInstance } from '@/commons/composables/useModalInstance'
import { t } from '@/commons/i18n/i18n'

import { AnotherMessageComposedAnswer } from '../types/composeLifecycle'

const { resolve, registerEnterHandler } = useModalInstance()

function discard(): void {
  resolve(AnotherMessageComposedAnswer.Discard)
}

function saveAsDraft(): void {
  resolve(AnotherMessageComposedAnswer.SaveAsDraft)
}

function cancel(): void {
  resolve(AnotherMessageComposedAnswer.Cancel)
}

onMounted(() => {
  registerEnterHandler(saveAsDraft)
})
</script>

<template>
  <span class="text">{{ t('MAILWEBCLIENT/CONFIRM_ANOTHER_MESSAGE_COMPOSED') }}</span>
  <div class="buttons">
    <span
      id="selenium_confirm_discard_button"
      class="button success"
      @click="discard"
    >{{ t('MAILWEBCLIENT/ACTION_DISCARD') }}</span>
    <span
      id="selenium_confirm_save_draft_button"
      class="button success"
      @click="saveAsDraft"
    >{{ t('MAILWEBCLIENT/ACTION_SAVE_DRAFT') }}</span>
    <span class="button secondary_button" @click="cancel">{{ t('COREWEBCLIENT/ACTION_CANCEL') }}</span>
  </div>
</template>

<script lang="ts">
export default {
  name: 'ConfirmAnotherMessageComposedModal',
}
</script>
