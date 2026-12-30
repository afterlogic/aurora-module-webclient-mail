<script setup lang="ts">
import { t } from '@/commons/i18n/i18n'

import type { MailMessageOpenPgpContext } from '../composables/useMailMessageOpenPgp'

defineProps<{
  openPgp: MailMessageOpenPgpContext
}>()
</script>

<template>
  <div
    v-if="openPgp.visibleEncryptedWithoutKeyNotice.value"
    class="notice"
  >
    <span>{{ t('OPENPGPWEBCLIENT/INFO_ENCRYPTED_MESSAGE_NO_PRIVATE_KEY') }}</span>
  </div>

  <div
    v-if="openPgp.visibleDecryptControl.value"
    class="notice"
  >
    <span>{{ t('OPENPGPWEBCLIENT/INFO_ENCRYPTED_MESSAGE') }}</span>
    <span> </span>
    <span class="link" data-test-id="mail-openpgp-decrypt" @click="openPgp.decryptMessage()">
      {{ t('OPENPGPWEBCLIENT/ACTION_DECRYPT') }}
    </span>
  </div>

  <div
    v-if="openPgp.visibleVerifyControl.value"
    class="notice"
  >
    <span>{{ t('OPENPGPWEBCLIENT/INFO_SIGNED_MESSAGE') }}</span>
    <span> </span>
    <span class="link" @click="openPgp.verifyMessage()">
      {{ t('OPENPGPWEBCLIENT/ACTION_VERIFY') }}
    </span>
  </div>
</template>

<script lang="ts">
export default {
  name: 'MailMessageOpenPgpControls',
}
</script>
