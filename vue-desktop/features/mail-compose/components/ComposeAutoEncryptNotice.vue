<script setup lang="ts">
import { computed } from 'vue'

import { t } from '@/commons/i18n/i18n'

import { useComposeOpenPgp } from '../composables/useComposeOpenPgp'

const { autoEncryptSignMessage, allowAutoEncryptSignMessage } = useComposeOpenPgp()

const showNotice = computed(() => allowAutoEncryptSignMessage.value)
</script>

<template>
  <div v-if="showNotice" class="notice notice-auto-encrypt">
    <div class="notice-auto-encrypt-icon"></div>
    <div>
      <label
        class="custom_checkbox"
        data-test-id="mail-compose-encrypt"
        :class="{ checked: autoEncryptSignMessage }"
      >
        <span class="icon"></span>
        <input v-model="autoEncryptSignMessage" type="checkbox" />
      </label>
      <label>{{ t('MAILWEBCLIENT/INFO_AUTO_ENCRYPT_SIGN_MESSAGE') }}</label>
    </div>
    <div class="notice-auto-encrypt-info">
      {{ t('MAILWEBCLIENT/INFO_MESSAGE_WILL_BE_CONVERTED_TO_PLAIN') }}
    </div>
  </div>
</template>

<script lang="ts">
export default {
  name: 'ComposeAutoEncryptNotice',
}
</script>
