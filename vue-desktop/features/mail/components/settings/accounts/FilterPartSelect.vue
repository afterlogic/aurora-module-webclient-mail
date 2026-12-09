<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'

export interface FilterPartOption {
  text: string
  value: number
}

const props = defineProps<{
  modelValue: number
  options: FilterPartOption[]
}>()

const emit = defineEmits<{
  'update:modelValue': [value: number]
}>()

const isExpanded = ref(false)
const rootRef = ref<HTMLElement | null>(null)

const selectedText = computed(
  () => props.options.find((option) => option.value === props.modelValue)?.text ?? props.options[0]?.text ?? '',
)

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

function selectOption(value: number): void {
  emit('update:modelValue', value)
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
            :key="option.value"
            class="item"
            :class="{ selected: option.value === modelValue }"
            @click.stop="selectOption(option.value)"
          >
            {{ option.text }}
          </span>
        </span>
      </span>
    </span>
  </span>
</template>
