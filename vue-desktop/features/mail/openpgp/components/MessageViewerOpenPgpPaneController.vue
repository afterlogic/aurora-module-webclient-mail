<script setup lang="ts">
import MailMessageOpenPgpControls from './MailMessageOpenPgpControls.vue'
import { useMailMessageViewerContext } from '@/features/mail/composables/useMailMessageViewerContext'

const viewer = useMailMessageViewerContext()
</script>

<template>
  <MailMessageOpenPgpControls
    v-if="viewer.openPgp.isEnabled.value"
    :open-pgp="viewer.openPgp"
  />
</template>

<script lang="ts">
export default {
  name: 'MessageViewerOpenPgpPaneController',
}
</script>
