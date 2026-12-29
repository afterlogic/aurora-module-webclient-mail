import $ from 'jquery'
import {
  onBeforeUnmount,
  onMounted,
  shallowRef,
  type Ref,
} from 'vue'

import '@/features/editor-summernote/summernote.css'
import '@/features/editor-summernote/styles.less'
import 'summernote/dist/summernote-lite.js'

import type { ComposeEditorSettings } from '@/commons/store'
import type { ComposeTemplateOption } from './useComposeTemplates'
import { legacyComposeFontSizeToPixels } from '../utils/legacyEditorFontSize'
import { sanitizePastedHtml } from '../utils/sanitizePastedHtml'

const DEFAULT_FONT = 'Tahoma'

export interface SummernoteEditorApi {
  getHtml: () => string
  setHtml: (html: string) => void
  focus: () => void
  isEmpty: () => boolean
  destroy: () => void
  insertHtml: (html: string) => void
  insertImage: (url: string, attributes?: Record<string, string>) => void
  isCodeViewActive: () => boolean
  toggleCodeView: () => void
  setDirection: (direction: 'rtl' | 'ltr') => void
  resizeSelectedImage: (width: string) => void
  removeSelectedImage: () => void
  getEditableElement: () => HTMLElement | null
  setReadonly: (readonly: boolean) => void
  clearUndoRedo: () => void
}

export interface SummernoteEditorButtonHandlers {
  onTemplateButtonClick?: (button: HTMLElement) => void
  onImageClick?: (image: HTMLImageElement, event: MouseEvent) => void
  onImageUpload?: (file: File) => void
}

export interface UseSummernoteEditorOptions extends SummernoteEditorButtonHandlers {
  settings: ComposeEditorSettings
  templates?: ComposeTemplateOption[]
  placeholder?: string
  onChange?: (html: string) => void
  onInit?: () => void
}

function buildToolbar(settings: ComposeEditorSettings, hasTemplates: boolean): unknown[] {
  const toolbar: unknown[] = [
    ['history', ['undo', 'redo']],
    ['font', ['bold', 'italic', 'underline', 'strikethrough']],
    ['fontname', ['fontname']],
    ['fontsize', ['fontsize']],
    ['color', ['color']],
    ['para', ['ul', 'ol', 'paragraph', 'blockquote']],
  ]

  const insertButtons: string[] = ['link']

  if (settings.allowInsertImage) {
    insertButtons.push('picture')
  }

  if (settings.allowHorizontalLineButton) {
    insertButtons.push('hr')
  }

  toolbar.push(['insert', insertButtons])

  if (settings.allowChangeInputDirection) {
    toolbar.push(['direction', ['composeRtl', 'composeLtr']])
  }

  toolbar.push(['clear', ['clear']])

  if (hasTemplates) {
    toolbar.push(['template', ['composeTemplate']])
  }

  if (settings.allowEditHtmlSource) {
    toolbar.push(['view', ['codeview']])
  }

  return toolbar
}

function buildCustomButtons(
  settings: ComposeEditorSettings,
  hasTemplates: boolean,
  handlers: SummernoteEditorButtonHandlers,
): Record<string, unknown> | undefined {
  const needsDirection = settings.allowChangeInputDirection
  const needsTemplate = hasTemplates

  if (!needsDirection && !needsTemplate) {
    return undefined
  }

  const allButtons = registerCustomButtons(handlers)
  const buttons: Record<string, unknown> = {}

  if (needsDirection) {
    buttons.composeRtl = allButtons.composeRtl
    buttons.composeLtr = allButtons.composeLtr
  }

  if (needsTemplate) {
    buttons.composeTemplate = allButtons.composeTemplate
  }

  return buttons
}

function registerCustomButtons(handlers: SummernoteEditorButtonHandlers): Record<string, unknown> {
  function createButton(options: Record<string, unknown>): JQuery<HTMLElement> {
    const ui = $.summernote.ui

    return ui.button(options).render()
  }

  return {
    composeRtl() {
      return createButton({
        contents: '<span class="note-icon-rtl">rtl</span>',
        tooltip: 'RTL',
        click() {
          document.execCommand('dir', false, 'rtl')
        },
      })
    },
    composeLtr() {
      return createButton({
        contents: '<span class="note-icon-ltr">ltr</span>',
        tooltip: 'LTR',
        click() {
          document.execCommand('dir', false, 'ltr')
        },
      })
    },
    composeTemplate() {
      return createButton({
        contents: '<span class="note-icon-template">T</span>',
        tooltip: 'Insert template',
        click() {
          handlers.onTemplateButtonClick?.(this as unknown as HTMLElement)
        },
      })
    },
  }
}

function tryPasteClipboardImage(
  event: ClipboardEvent,
  onImageUpload?: (file: File) => void,
): boolean {
  const items = event.clipboardData?.items

  if (!items || !onImageUpload) {
    return false
  }

  for (const item of items) {
    if (!item.type.startsWith('image/')) {
      continue
    }

    const file = item.getAsFile()

    if (!file) {
      continue
    }

    event.preventDefault()
    onImageUpload(file)
    return true
  }

  return false
}

export function useSummernoteEditor(
  containerRef: Ref<HTMLElement | null>,
  options: UseSummernoteEditorOptions,
): { api: SummernoteEditorApi } {
  const $editor = shallowRef<JQuery<HTMLElement> | null>(null)
  let suppressChange = false
  let selectedImage: HTMLImageElement | null = null
  let editableClickHandler: ((event: MouseEvent) => void) | null = null
  let editablePasteHandler: ((event: ClipboardEvent) => void) | null = null

  const api: SummernoteEditorApi = {
    getHtml(): string {
      if (!$editor.value) {
        return ''
      }

      return String($editor.value.summernote('code') ?? '')
    },
    setHtml(html: string): void {
      if (!$editor.value) {
        return
      }

      suppressChange = true
      try {
        $editor.value.summernote('code', html)
        $editor.value.summernote('editor.commit')
      } finally {
        suppressChange = false
      }
    },
    focus(): void {
      $editor.value?.summernote('focus')
    },
    isEmpty(): boolean {
      if (!$editor.value) {
        return true
      }

      return Boolean($editor.value.summernote('isEmpty'))
    },
    destroy(): void {
      detachEditableHandlers()

      if (!$editor.value) {
        return
      }

      $editor.value.summernote('destroy')
      $editor.value = null
    },
    insertHtml(html: string): void {
      $editor.value?.summernote('pasteHTML', html)
    },
    insertImage(url: string, attributes: Record<string, string> = {}): void {
      if (!$editor.value) {
        return
      }

      const attributeString = Object.entries(attributes)
        .map(([key, value]) => `${key}="${value.replace(/"/g, '&quot;')}"`)
        .join(' ')

      const imageHtml =
        attributeString === ''
          ? `<img src="${url}" />`
          : `<img src="${url}" ${attributeString} />`

      $editor.value.summernote('pasteHTML', imageHtml)
    },
    isCodeViewActive(): boolean {
      if (!$editor.value) {
        return false
      }

      return Boolean($editor.value.summernote('codeview.isActivated'))
    },
    toggleCodeView(): void {
      $editor.value?.summernote('codeview.toggle')
    },
    setDirection(direction: 'rtl' | 'ltr'): void {
      const editable = api.getEditableElement()

      if (editable) {
        editable.setAttribute('dir', direction)
      }
    },
    resizeSelectedImage(width: string): void {
      if (!selectedImage) {
        return
      }

      if (width === '') {
        selectedImage.style.width = ''
        selectedImage.style.height = ''
      } else {
        selectedImage.style.width = width
        selectedImage.style.height = 'auto'
      }
    },
    removeSelectedImage(): void {
      selectedImage?.remove()
      selectedImage = null
    },
    getEditableElement(): HTMLElement | null {
      const element = containerRef.value

      if (!element) {
        return null
      }

      return (
        element.parentElement?.querySelector('.note-editable') ??
        element.querySelector('.note-editable')
      )
    },
    setReadonly(readonly: boolean): void {
      const editable = api.getEditableElement()

      if (editable) {
        editable.setAttribute('contenteditable', readonly ? 'false' : 'true')
      }
    },
    clearUndoRedo(): void {
      suppressChange = true
      try {
        $editor.value?.summernote('editor.commit')
      } finally {
        suppressChange = false
      }
    },
  }

  function detachEditableHandlers(): void {
    const editable = api.getEditableElement()

    if (editable && editableClickHandler) {
      editable.removeEventListener('click', editableClickHandler)
    }

    if (editable && editablePasteHandler) {
      editable.removeEventListener('paste', editablePasteHandler, true)
    }

    editableClickHandler = null
    editablePasteHandler = null
    selectedImage = null
  }

  function attachEditableHandlers(): void {
    detachEditableHandlers()

    const editable = api.getEditableElement()

    if (!editable) {
      return
    }

    editableClickHandler = (event: MouseEvent) => {
      const target = event.target

      if (!(target instanceof HTMLImageElement)) {
        selectedImage = null
        return
      }

      selectedImage = target
      options.onImageClick?.(target, event)
    }

    editable.addEventListener('click', editableClickHandler)

    editablePasteHandler = (event: ClipboardEvent) => {
      if (options.settings.alwaysTryUseImageWhilePasting) {
        if (tryPasteClipboardImage(event, options.onImageUpload)) {
          return
        }
      }

      const html = event.clipboardData?.getData('text/html')

      if (!html) {
        return
      }

      const cleaned = sanitizePastedHtml(html)

      if (cleaned === null) {
        return
      }

      event.preventDefault()
      event.stopPropagation()
      document.execCommand('insertHTML', false, cleaned)
    }

    editable.addEventListener('paste', editablePasteHandler, true)
  }

  function init(): void {
    const element = containerRef.value

    if (!element || $editor.value) {
      return
    }

    const fontName = options.settings.defaultFontName || DEFAULT_FONT
    const fontNames = [
      'Arial',
      'Arial Black',
      'Comic Sans MS',
      'Courier New',
      'Helvetica',
      'Impact',
      fontName,
      'Times New Roman',
      'Verdana',
    ]

    if (!fontNames.includes(fontName)) {
      fontNames.push(fontName)
    }

    const $element = $(element)
    $editor.value = $element

    const customButtons = buildCustomButtons(
      options.settings,
      (options.templates?.length ?? 0) > 0,
      options,
    )

    $element.summernote({
      placeholder: options.placeholder ?? '',
      fontNames,
      fontNamesIgnoreCheck: [fontName],
      toolbar: buildToolbar(options.settings, (options.templates?.length ?? 0) > 0),
      ...(customButtons ? { buttons: customButtons } : {}),
      // Dialogs must live on body: backdrop is always appended to body (z-index 1040),
      // while compose popup uses z-index 1000 — an in-container modal ends up behind it.
      dialogsInBody: true,
      disableResizeEditor: true,
      height: null,
      callbacks: {
        onInit(): void {
          $element.summernote('fontName', fontName)
          attachEditableHandlers()

          const editable = api.getEditableElement()
          const fontSize = options.settings.defaultFontSize

          if (editable && fontSize > 0) {
            editable.style.fontSize = legacyComposeFontSizeToPixels(fontSize)
          }

          options.onInit?.()
        },
        onChange(contents: string): void {
          if (suppressChange) {
            return
          }

          options.onChange?.(contents)
        },
        onFocus(): void {
          attachEditableHandlers()
        },
        onImageUpload(files: File[]): void {
          const file = files[0]

          if (file) {
            options.onImageUpload?.(file)
          }
        },
      },
    })
  }

  onMounted(() => {
    init()
  })

  onBeforeUnmount(() => {
    api.destroy()
  })

  return { api }
}
