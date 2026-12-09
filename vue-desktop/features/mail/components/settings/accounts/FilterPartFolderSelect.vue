<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'

import type { FolderSelectOption } from '../../../utils/accountFolderSettingsHelpers'

const props = defineProps<{
  modelValue: string
  options: FolderSelectOption[]
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const isExpanded = ref(false)
const rootRef = ref<HTMLElement | null>(null)

const selectedText = computed(() => {
  const selected = props.options.find((option) => option.fullName === props.modelValue)

  return selected?.translatedDisplayName ?? props.options[0]?.translatedDisplayName ?? ''
})

let documentClickListener: ((event: MouseEvent) => void) | null = null

function detachDocumentClickListener(): void {
  if (documentClickListener) {
    document.removeEventListener('click', documentClickListener)
    documentClickListener = null
  }
}

function setExpanded(value: boolean): void {
  isExpanded.value = value

  if (!value) {
    detachDocumentClickListener()
    return
  }

  window.setTimeout(() => {
    documentClickListener = (event: MouseEvent) => {
      const root = rootRef.value

      if (root && !root.contains(event.target as Node)) {
        setExpanded(false)
      }
    }

    document.addEventListener('click', documentClickListener)
  }, 0)
}

function toggleExpanded(event: MouseEvent): void {
  event.stopPropagation()
  setExpanded(!isExpanded.value)
}

function selectOption(fullName: string, disabled?: boolean): void {
  if (disabled) {
    return
  }

  emit('update:modelValue', fullName)
  setExpanded(false)
}

onUnmounted(() => {
  detachDocumentClickListener()
})
</script>

<template>
  <span ref="rootRef" class="part field" :class="{ expand: isExpanded }" @click="toggleExpanded">
    <span class="link">{{ selectedText }}</span>
    <span class="dropdown">
      <span class="dropdown_helper">
        <span class="dropdown_arrow"><span></span></span>
        <span class="dropdown_content">
          <span
            v-for="option in options"
            :key="option.fullName"
            class="item"
            :class="{
              selected: option.fullName === modelValue,
              disabled: option.disabled,
            }"
            @click.stop="selectOption(option.fullName, option.disabled)"
          >
            {{ option.translatedDisplayName }}
          </span>
        </span>
      </span>
    </span>
  </span>
</template>
