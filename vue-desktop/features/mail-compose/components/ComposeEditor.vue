<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { useModal } from '@/commons/composables/useModal'
import { t } from '@/commons/i18n/i18n'
import { useSettingsStore } from '@/commons/store'

import { useComposeForm } from '../composables/useComposeForm'
import { useComposeOpenPgp } from '../composables/useComposeOpenPgp'
import { useComposeRoute } from '../composables/useComposeRoute'
import { useComposeTemplates, type ComposeTemplateOption } from '../composables/useComposeTemplates'
import { useSummernoteEditor } from '../composables/useSummernoteEditor'
import {
  closeVisibleSummernoteDialogs,
  hasVisibleSummernoteDialog,
} from '../utils/composeEscapeHandler'
import { htmlToPlain, isHtmlText, plainToHtml } from '../utils/composeText'

const editorRef = ref<HTMLElement | null>(null)
const plainTextRef = ref<HTMLTextAreaElement | null>(null)
const showTemplatePopup = ref(false)
const showImageResizePopup = ref(false)
const imageResizeTop = ref(0)
const imageResizeLeft = ref(0)
const plainTextMode = ref(false)
const templatePopupAnchor = ref<HTMLElement | null>(null)

const settingsStore = useSettingsStore()
const { accountId } = useComposeRoute()
const { templates } = useComposeTemplates(accountId)
const { confirm } = useModal()

const {
  registerEditor,
  unregisterEditor,
  notifyEditorReady,
  onEditorChange,
  addInlineImageFile,
  state,
  attachments,
  addFilesFromList,
  uploaderDragOver,
  onDragEnter,
  onDragLeave,
  onDragOver,
  onDrop,
} = useComposeForm()
const { disableBodyEdit } = useComposeOpenPgp()

const hasTemplates = computed(
  () => settingsStore.composeEditorSettings.allowInsertTemplateOnCompose && templates.value.length > 0,
)

const plainTextToggleTitle = computed(() =>
  plainTextMode.value
    ? t('MAILWEBCLIENT/LINK_TURNOFF_PLAINTEXT')
    : t('MAILWEBCLIENT/LINK_TURNON_PLAINTEXT'),
)

const { api } = useSummernoteEditor(editorRef, {
  settings: settingsStore.composeEditorSettings,
  templates: templates.value,
  placeholder: t('MAILWEBCLIENT/LABEL_MESSAGE'),
  onChange: (html) => {
    if (!plainTextMode.value) {
      onEditorChange(html)
    }
  },
  onImageUpload(file) {
    addInlineImageFile(file, {
      onReady: ({ uploadUid, viewUrl }) => {
        api.insertImage(viewUrl, {
          'data-x-src-cid': uploadUid,
        })
        onEditorChange(api.getHtml())
      },
      onError: () => {
        // Upload errors are surfaced by the attachments composable.
      },
    })
  },
  onTemplateButtonClick(button) {
    templatePopupAnchor.value = button
    showImageResizePopup.value = false
    showTemplatePopup.value = true
  },
  onImageClick(_image, event) {
    if (settingsStore.composeEditorSettings.imageResizeOptions.length === 0) {
      return
    }

    showTemplatePopup.value = false
    imageResizeTop.value = event.clientY
    imageResizeLeft.value = event.clientX
    showImageResizePopup.value = true
  },
})

const editorWrapperClass = computed(() => ({
  plaintext_mode: plainTextMode.value,
  edit_source_mode: api.isCodeViewActive(),
}))

function closePopups(): void {
  showTemplatePopup.value = false
  showImageResizePopup.value = false
}

function hasOpenedPopup(): boolean {
  return (
    showTemplatePopup.value ||
    showImageResizePopup.value ||
    hasVisibleSummernoteDialog()
  )
}

function closeAllPopups(): void {
  closePopups()
  closeVisibleSummernoteDialogs()
}

function onDocumentClick(event: MouseEvent): void {
  const target = event.target

  if (!(target instanceof HTMLElement)) {
    return
  }

  if (target.closest('.compose_editor_dropdown')) {
    return
  }

  closePopups()
}

function getCurrentBody(): string {
  if (plainTextMode.value) {
    return plainTextRef.value?.value ?? ''
  }

  return api.getHtml()
}

function setCurrentBody(body: string, asPlain: boolean | null = null): void {
  if (asPlain === true) {
    plainTextMode.value = true
  } else if (asPlain === false) {
    plainTextMode.value = false
  }

  if (plainTextMode.value) {
    const plainBody = isHtmlText(body) ? htmlToPlain(body) : body

    if (plainTextRef.value) {
      plainTextRef.value.value = plainBody
    }

    state.body = plainBody
    state.isHtml = false
    return
  }

  const htmlBody = isHtmlText(body) ? body : plainToHtml(body)
  api.setHtml(htmlBody)
  state.body = htmlBody
  state.isHtml = true
}

function syncPlainTextChange(): void {
  const plainBody = plainTextRef.value?.value ?? ''
  state.body = plainBody
  state.isHtml = false
  onEditorChange(plainBody)
}

async function togglePlainTextMode(): Promise<void> {
  if (plainTextMode.value) {
    const htmlBody = `<div>${plainToHtml(getCurrentBody())}</div>`
    plainTextMode.value = false
    setCurrentBody(htmlBody, false)
    return
  }

  try {
    await confirm({
      message: t('MAILWEBCLIENT/CONFIRM_HTML_TO_PLAIN_FORMATTING'),
      okText: t('COREWEBCLIENT/ACTION_OK'),
      cancelText: t('COREWEBCLIENT/ACTION_CANCEL'),
    })
  } catch {
    return
  }

  setCurrentBody(api.getHtml(), true)
}

function insertTemplate(template: ComposeTemplateOption, event: MouseEvent): void {
  event.stopPropagation()
  api.insertHtml(template.text)

  if (state.subject.trim() === '' && template.subject.trim() !== '') {
    state.subject = template.subject
  }

  closePopups()
  onEditorChange(api.getHtml())
  api.focus()
}

function resizeImage(width: string): void {
  api.resizeSelectedImage(width)
  showImageResizePopup.value = false
  onEditorChange(api.getHtml())
}

function removeImage(): void {
  api.removeSelectedImage()
  showImageResizePopup.value = false
  onEditorChange(api.getHtml())
}

const composeEditorApi = {
  getHtml: getCurrentBody,
  setHtml: (html: string) => {
    setCurrentBody(html)
  },
  focus: () => {
    if (plainTextMode.value) {
      plainTextRef.value?.focus()
      return
    }

    api.focus()
  },
  isEmpty: () => {
    if (plainTextMode.value) {
      return (plainTextRef.value?.value.trim() ?? '') === ''
    }

    return api.isEmpty()
  },
  isHtmlMode: () => !plainTextMode.value,
  getPlainText: () => {
    if (plainTextMode.value) {
      return plainTextRef.value?.value ?? ''
    }

    return htmlToPlain(api.getHtml())
  },
  setPlainText: (text: string) => {
    setCurrentBody(text, true)
  },
  setPlainTextMode: () => {
    plainTextMode.value = true
    state.isHtml = false
  },
  setHtmlText: (html: string) => {
    setCurrentBody(html, false)
  },
  setHtmlTextMode: () => {
    plainTextMode.value = false
    state.isHtml = true
  },
  hasAttachments: () => attachments.value.some((item) => !item.inline),
  clearUndoRedo: () => {
    api.clearUndoRedo()
  },
  hasOpenedPopup,
  closeAllPopups,
}

watch(disableBodyEdit, (disabled) => {
  api.setReadonly(disabled)
}, { immediate: true })

onMounted(() => {
  registerEditor(composeEditorApi)
  document.addEventListener('click', onDocumentClick)
  api.setReadonly(disableBodyEdit.value)

  if (state.body) {
    setCurrentBody(state.body)
  }

  void nextTick(() => {
    notifyEditorReady()
  })
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick)
  unregisterEditor()
})
</script>

<template>
  <div
    class="panel_center"
    @dragenter.prevent="onDragEnter"
    @dragleave.prevent="onDragLeave"
    @dragover="onDragOver"
    @drop.prevent="onDrop"
  >
    <div
      class="html_editor html_editor__summernote compose_editor"
      :class="editorWrapperClass"
      data-test-id="mail-compose-body"
    >
      <div
        v-if="disableBodyEdit"
        class="disable_mask"
      ></div>

      <div class="workarea compose_editor__workarea">
        <div
          ref="editorRef"
          class="compose_editor__area"
        ></div>

        <div
          v-show="plainTextMode"
          class="plaintext compose_editor__plaintext"
        >
          <textarea
            ref="plainTextRef"
            :placeholder="t('MAILWEBCLIENT/LABEL_MESSAGE')"
            :readonly="disableBodyEdit"
            @input="syncPlainTextChange"
          ></textarea>
        </div>

        <a
          v-if="settingsStore.composeEditorSettings.allowComposePlainText && !disableBodyEdit && !api.isCodeViewActive()"
          href="javascript:void(0);"
          class="plaintext_switcher"
          @click.prevent="togglePlainTextMode"
        >
          {{ plainTextToggleTitle }}
        </a>

        <div
          class="uploader_mask"
          :class="{ active: uploaderDragOver }"
        >
          <div class="inner"></div>
        </div>
      </div>

      <div
        v-if="showTemplatePopup && hasTemplates"
        class="inline_popup compose_editor_dropdown compose_editor_template_popup"
        :style="{
          top: `${templatePopupAnchor?.offsetTop ?? 0}px`,
          left: `${templatePopupAnchor?.offsetLeft ?? 0}px`,
        }"
        @click.stop
      >
        <div
          v-for="(template, index) in templates"
          :key="`${template.subject}-${index}`"
          class="compose_editor_template_item"
          @click="insertTemplate(template, $event)"
        >
          {{ template.subject }}
        </div>
      </div>

      <div
        v-if="showImageResizePopup && settingsStore.composeEditorSettings.imageResizeOptions.length > 0"
        class="inline_popup compose_editor_dropdown compose_editor_resize_popup"
        :style="{
          top: `${imageResizeTop}px`,
          left: `${imageResizeLeft}px`,
        }"
        @click.stop
      >
        <span
          v-for="option in settingsStore.composeEditorSettings.imageResizeOptions"
          :key="option.labelKey"
          class="button"
          @click="resizeImage(option.value)"
        >
          {{ t(option.labelKey) }}
        </span>
        <span
          class="button"
          @click="removeImage"
        >
          {{ t('COREWEBCLIENT/ACTION_REMOVE') }}
        </span>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
export default {
  name: 'ComposeEditor',
}
</script>

<style scoped>
.compose_editor__workarea {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  position: relative;
}

.plaintext_switcher {
  bottom: 0;
  font-size: 11pt;
  position: absolute;
  right: 12px;
}

.compose_editor_dropdown {
  background: #eeeeee;
  border: 1px solid #cccccc;
  border-radius: 0 0 3px 3px;
  padding: 8px;
  position: absolute;
  z-index: 20;
}

.compose_editor_template_item {
  border-top: 1px solid #cbc8c0;
  cursor: pointer;
  padding: 10px;
  white-space: nowrap;
}

.compose_editor_template_item:hover {
  background: #e0e0e0;
}

.compose_editor_template_item:first-child {
  border-top: 0;
}
</style>
