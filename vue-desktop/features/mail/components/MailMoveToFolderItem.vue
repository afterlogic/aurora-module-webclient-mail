<script setup lang="ts">
import type { MailFolder } from '../utils/mailFolder'
import {
  canFolderBeMovedTo,
  canFolderBeSelected,
  getFolderDisplayName,
} from '../utils/mailFolderDisplay'

const props = defineProps<{
  folder: MailFolder
  currentFolderFullName: string
  isSearchMultiFolders: boolean
}>()

const isMac = navigator.platform.toUpperCase().includes('MAC')

const emit = defineEmits<{
  select: [folderFullName: string, copy: boolean]
}>()

function onFolderClick(folderFullName: string, event: MouseEvent): void {
  event.stopPropagation()

  if (!canFolderBeSelected(props.folder)) {
    return
  }

  if (!props.isSearchMultiFolders && folderFullName === props.currentFolderFullName) {
    return
  }

  const copy = isMac ? event.metaKey : event.ctrlKey

  emit('select', folderFullName, copy)
}
</script>

<template>
  <span
    v-if="folder.exists && canFolderBeMovedTo(folder)"
    :class="`item folder-level${folder.displayedLevel + 1}`"
  >
    <span
      class="folder"
      data-test-id="mail-move-folder-item"
      :class="{
        disabled: !isSearchMultiFolders && folder.fullName === currentFolderFullName,
        unselectable: !canFolderBeSelected(folder),
      }"
      :data-folder="canFolderBeSelected(folder) ? folder.fullName : undefined"
      @click="onFolderClick(folder.fullName, $event)"
    >
      <span class="title">{{ getFolderDisplayName(folder) }}</span>
    </span>
    <span v-if="!folder.isNamespace" class="children">
      <MailMoveToFolderItem
        v-for="child in folder.children"
        :key="child.fullName"
        :folder="child"
        :current-folder-full-name="currentFolderFullName"
        :is-search-multi-folders="isSearchMultiFolders"
        @select="(folderName: string, copy: boolean) => emit('select', folderName, copy)"
      />
    </span>
  </span>
  <template v-else-if="folder.isNamespace || (folder.exists && !canFolderBeMovedTo(folder))">
    <MailMoveToFolderItem
      v-for="child in folder.children"
      :key="child.fullName"
      :folder="child"
      :current-folder-full-name="currentFolderFullName"
      :is-search-multi-folders="isSearchMultiFolders"
      @select="(folderName: string, copy: boolean) => emit('select', folderName, copy)"
    />
  </template>
</template>

<script lang="ts">
export default {
  name: 'MailMoveToFolderItem',
}
</script>
