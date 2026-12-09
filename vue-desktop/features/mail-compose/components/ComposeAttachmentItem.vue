<script setup lang="ts">
import { computed } from 'vue'

import AppFileView from '@/commons/components/AppFileView.vue'
import { useFileViewItemState } from '@/commons/composables/useFileViewItemsState'

import type { ComposeAttachment } from '../types/compose'
import { composeAttachmentToFileViewItem } from '../utils/composeAttachmentToFileViewItem'

const props = defineProps<{
  attachment: ComposeAttachment
}>()

const emit = defineEmits<{
  remove: [uploadUid: string]
}>()

const sourceFileViewItem = computed(() => composeAttachmentToFileViewItem(props.attachment))
const fileViewItem = useFileViewItemState(sourceFileViewItem)

function onCancel(): void {
  emit('remove', props.attachment.uploadUid)
}
</script>

<template>
  <AppFileView
    :file="fileViewItem"
    @cancel="onCancel"
  />
</template>

<script lang="ts">
export default {
  name: 'ComposeAttachmentItem',
}
</script>
