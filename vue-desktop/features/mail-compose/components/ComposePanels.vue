<script setup lang="ts">
import { computed } from 'vue'

import AppSplitPanels from '@/commons/components/AppSplitPanels.vue'

import ComposeAttachmentsPanel from './ComposeAttachmentsPanel.vue'
import ComposeEditor from './ComposeEditor.vue'
import ComposeHeaders from './ComposeHeaders.vue'
import ComposeHotkeysHints from './ComposeHotkeysHints.vue'
import ComposeToolbar from './ComposeToolbar.vue'
import { useComposeOpenPgp } from '../composables/useComposeOpenPgp'

const { autoEncryptSignMessage } = useComposeOpenPgp()

const composePanelClass = computed(() => ({
  'compose-auto-encrypt': autoEncryptSignMessage.value,
}))
</script>

<template>
  <div class="panels compose_shell_panels" data-test-id="mail-compose">
    <div class="panel compose" :class="composePanelClass">
      <div class="panel_content">
        <ComposeToolbar />

        <div class="middle_bar compose_shell_middle_bar">
          <AppSplitPanels
            storage-prefix="aurora_mail_compose_"
            :sizes="[80, 20]"
            panels-class="compose_split_panels"
          >
            <template #panel-1>
              <div class="panel message_panel">
                <div class="panel_content">
                  <div class="middle_bar">
                    <ComposeHeaders />
                    <ComposeEditor />
                    <ComposeHotkeysHints />
                  </div>
                </div>
              </div>
            </template>

            <template #panel-2>
              <ComposeAttachmentsPanel />
            </template>
          </AppSplitPanels>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
export default {
  name: 'ComposePanels',
}
</script>

<style scoped>
.compose_shell_panels,
.compose_shell_middle_bar {
  height: 100%;
}

.compose_shell_panels :deep(.compose_split_panels) {
  height: 100%;
}

.compose_shell_panels :deep(.panel.message_panel),
.compose_shell_panels :deep(.panel.attachments_panel) {
  height: 100%;
}
</style>
