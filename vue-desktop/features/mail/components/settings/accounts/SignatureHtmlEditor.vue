<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { showError } from '@/commons/composables/useReportPanel'
import { useSettingsStore } from '@/commons/store'
import { t } from '@/commons/i18n/i18n'

import { useSummernoteEditor } from '@/features/mail-compose/composables/useSummernoteEditor'
import { showErrorIfImageUploadSizeLimit } from '@/features/mail-compose/utils/imageUploadSizeLimit'

const props = defineProps<{
  modelValue: string
  disabled?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const settingsStore = useSettingsStore()
const editorRef = ref<HTMLElement | null>(null)

function applyEditorBackground(): void {
  const root = editorRef.value?.parentElement

  if (!root) {
    return
  }

  root.style.backgroundColor = '#ffffff'

  const noteEditor = root.querySelector('.note-editor')

  if (noteEditor instanceof HTMLElement) {
    noteEditor.style.backgroundColor = '#ffffff'
  }

  const editingArea = root.querySelector('.note-editing-area')

  if (editingArea instanceof HTMLElement) {
    editingArea.style.backgroundColor = '#ffffff'
  }

  const editable = root.querySelector('.note-editable')

  if (editable instanceof HTMLElement) {
    editable.style.backgroundColor = '#ffffff'
  }
}

function insertInlineSignatureImage(file: File): void {
  if (props.disabled) {
    return
  }

  const { allowInsertImage } = settingsStore.composeEditorSettings

  if (!allowInsertImage) {
    return
  }

  if (!file.type.startsWith('image/')) {
    showError(t('MAILWEBCLIENT/ERROR_NOT_IMAGE_CHOOSEN'))
    return
  }

  if (showErrorIfImageUploadSizeLimit(file.name, file.size)) {
    return
  }

  const reader = new FileReader()

  reader.onload = (event) => {
    const dataUrl = event.target?.result

    if (typeof dataUrl !== 'string') {
      return
    }

    api.insertImage(dataUrl)
    emit('update:modelValue', api.getHtml())
  }

  reader.readAsDataURL(file)
}

const { api } = useSummernoteEditor(editorRef, {
  settings: settingsStore.composeEditorSettings,
  placeholder: '',
  onInit: applyEditorBackground,
  onChange(html) {
    emit('update:modelValue', html)
  },
  onImageUpload: insertInlineSignatureImage,
})

onMounted(async () => {
  await nextTick()
  api.setHtml(props.modelValue)
  api.setReadonly(props.disabled === true)
  applyEditorBackground()
})

watch(
  () => props.modelValue,
  (value) => {
    if (api.getHtml() !== value) {
      api.setHtml(value)
    }
  },
)

watch(
  () => props.disabled,
  async (disabled) => {
    api.setReadonly(disabled === true)
    await nextTick()
    applyEditorBackground()
  },
)

onBeforeUnmount(() => {
  api.destroy()
})

defineExpose({
  getHtml: () => api.getHtml(),
  setHtml: (html: string) => api.setHtml(html),
})
</script>

<template>
  <div class="editor">
    <div class="html_editor signature_html_editor">
      <div ref="editorRef" class="signature_html_editor__area"></div>
    </div>
  </div>
</template>

<style scoped>
.editor {
  flex: 1;
  min-height: 180px;
}

.signature_html_editor {
  min-height: 180px;
  width: 100%;
}

.signature_html_editor :deep(.note-editor.note-frame),
.signature_html_editor :deep(.note-editor.note-airframe) {
  background: #ffffff;
  border: 1px solid #e2e2e2;
  border-radius: 0;
  display: flex;
  flex-direction: column;
  min-height: 180px;
  overflow: hidden;
}

.signature_html_editor :deep(.note-toolbar) {
  background: #f7f7f7;
  border-bottom: 1px solid #e2e2e2;
}

.signature_html_editor :deep(.note-editing-area) {
  background: #ffffff;
  flex: 1;
  min-height: 0;
}

.signature_html_editor :deep(.note-editable) {
  background: #ffffff !important;
  font-family: Tahoma, sans-serif;
  font-size: 13pt;
  min-height: 140px;
}

.signature_html_editor :deep(.note-editable[contenteditable='false']) {
  background-color: #ffffff !important;
  opacity: 0.4;
}
</style>
