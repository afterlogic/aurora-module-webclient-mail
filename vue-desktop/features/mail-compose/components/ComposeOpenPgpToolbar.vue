<script setup lang="ts">
import { computed } from 'vue'

import { t } from '@/commons/i18n/i18n'

import { useComposeOpenPgp } from '../composables/useComposeOpenPgp'

const {
  showOpenPgpToolbar,
  visibleDoPgpButton,
  visibleUndoPgpButton,
  canOpenPgpPopup,
  openPgpPopup,
  undoPgp,
} = useComposeOpenPgp()

const showToolbar = computed(() => showOpenPgpToolbar.value)
</script>

<template>
  <template v-if="showToolbar">
    <span
      v-if="visibleDoPgpButton"
      class="item pgp"
      :class="{ compose_shell_disabled: !canOpenPgpPopup }"
      :title="t('OPENPGPWEBCLIENT/ACTION_SIGN_ENCRYPT')"
      @click.prevent="openPgpPopup"
    >
      <span class="icon"></span>
      <span class="text">{{ t('OPENPGPWEBCLIENT/ACTION_SIGN_ENCRYPT') }}</span>
    </span>

    <span
      v-if="visibleUndoPgpButton"
      class="item pgp"
      :title="t('OPENPGPWEBCLIENT/ACTION_UNDO_PGP')"
      @click.prevent="undoPgp"
    >
      <span class="icon"></span>
      <span class="text">{{ t('OPENPGPWEBCLIENT/ACTION_UNDO_PGP') }}</span>
    </span>
  </template>
</template>

<script lang="ts">
export default {
  name: 'ComposeOpenPgpToolbar',
}
</script>

<style scoped>
.compose_shell_disabled {
  cursor: default;
  opacity: 0.55;
  pointer-events: none;
}
</style>
