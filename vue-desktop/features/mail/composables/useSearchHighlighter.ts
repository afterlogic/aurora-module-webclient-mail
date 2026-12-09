import { watch, type Ref } from 'vue'

const HIGHLIGHT_KEYWORDS = [
  'from:',
  'to:',
  'subject:',
  'text:',
  'email:',
  'has:',
  'date:',
  'body:',
  'folders:',
]

const KEYWORD_PATTERN = new RegExp(
  '(\\b' +
    HIGHLIGHT_KEYWORDS.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|\\b') +
    ')',
  'g',
)

const TABOO_LANGUAGES = [
  'zh',
  'zh-TW',
  'zh-CN',
  'zh-HK',
  'zh-SG',
  'zh-MO',
  'ja',
  'ja-JP',
  'ko',
  'ko-KR',
  'vi',
  'vi-VN',
  'th',
  'th-TH',
]

function getCaretOffset(element: HTMLElement): number {
  const selection = window.getSelection()

  if (!selection || selection.rangeCount === 0) {
    return 0
  }

  const range = selection.getRangeAt(0)
  const preSelectionRange = range.cloneRange()
  preSelectionRange.selectNodeContents(element)
  preSelectionRange.setEnd(range.startContainer, range.startOffset)

  const offset = preSelectionRange.toString().length

  if (element.innerHTML.length < offset) {
    return 0
  }

  return offset
}

function setCursor(element: HTMLElement, position: number): void {
  const range = document.createRange()
  const selection = window.getSelection()

  if (!selection) {
    return
  }

  let currentPos = 0
  let targetNode: Node | null = null
  let targetOffset = 0

  function walk(node: Node): boolean {
    if (node.nodeType === Node.TEXT_NODE) {
      const length = node.textContent?.length ?? 0

      if (currentPos + length >= position) {
        targetNode = node
        targetOffset = position - currentPos
        return true
      }

      currentPos += length
    } else {
      for (const child of Array.from(node.childNodes)) {
        if (walk(child)) {
          return true
        }
      }
    }

    return false
  }

  walk(element)

  if (targetNode) {
    range.setStart(targetNode, targetOffset)
    range.setEnd(targetNode, targetOffset)
    selection.removeAllRanges()
    selection.addRange(range)
  }
}

function createTextWithNbsp(text: string): DocumentFragment {
  const fragment = document.createDocumentFragment()

  for (const char of text) {
    fragment.appendChild(document.createTextNode(char === ' ' ? '\u00A0' : char))
  }

  return fragment
}

function buildHighlightedHTML(text: string): DocumentFragment {
  const fragment = document.createDocumentFragment()

  KEYWORD_PATTERN.lastIndex = 0

  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = KEYWORD_PATTERN.exec(text)) !== null) {
    if (match.index > lastIndex) {
      const beforeText = text.slice(lastIndex, match.index)
      fragment.appendChild(createTextWithNbsp(beforeText))
    }

    const span = document.createElement('span')
    span.className = 'search_highlight'
    span.textContent = match[0]
    fragment.appendChild(span)

    lastIndex = match.index + match[0].length
  }

  if (lastIndex < text.length) {
    const remainingText = text.slice(lastIndex)
    fragment.appendChild(createTextWithNbsp(remainingText))
  }

  if (fragment.childNodes.length === 0) {
    fragment.appendChild(createTextWithNbsp(text))
  }

  return fragment
}

function clearText(text: string): string {
  return text.replace(/\u00A0/g, ' ').replace(/\uC2A0/g, ' ').replace(/\s+/g, ' ')
}

export function useSearchHighlighter(
  editableRef: Ref<HTMLElement | null>,
  searchInput: Ref<string>,
  searchHighlightedInputFormatted: Ref<string>,
) {
  const userLanguage = window.navigator.language || ''
  const shouldHighlight = !TABOO_LANGUAGES.some((lang) => {
    if (lang.length === 2) {
      return userLanguage.startsWith(lang)
    }
    return userLanguage === lang
  })

  let prevKey = ''
  let prevKeyCode = ''

  function applyHighlight(): void {
    if (!shouldHighlight) {
      return
    }

    const el = editableRef.value

    if (!el) {
      return
    }

    const isElementFocused = document.activeElement === el
    let caretPos = 0

    if (isElementFocused) {
      caretPos = getCaretOffset(el)
    }

    const fragment = buildHighlightedHTML(searchHighlightedInputFormatted.value)
    el.innerHTML = ''
    el.appendChild(fragment)

    if (isElementFocused) {
      setCursor(el, caretPos)
    }
  }

  function onKeyup(event: KeyboardEvent): void {
    const { key, ctrlKey, shiftKey } = event

    if (
      key === 'Shift' ||
      key === 'Alt' ||
      key === 'Control' ||
      key === 'Meta' ||
      key === 'ArrowLeft' ||
      key === 'ArrowRight' ||
      key === 'ArrowUp' ||
      key === 'ArrowDown' ||
      key === 'Home' ||
      key === 'End' ||
      key === 'PageUp' ||
      key === 'PageDown' ||
      (ctrlKey && key === 'a') ||
      (prevKeyCode === 'Control' && key === 'a')
    ) {
      prevKey = key
      prevKeyCode = event.code
      return
    }

    prevKey = key
    prevKeyCode = event.code

    const el = editableRef.value

    if (el) {
      searchInput.value = clearText(el.textContent ?? '')
    }

    applyHighlight()
  }

  function onPaste(event: ClipboardEvent): void {
    if (document.queryCommandSupported('insertText')) {
      event.preventDefault()

      let text = ''

      if (event.clipboardData) {
        text = event.clipboardData.getData('text/plain')
      }

      document.execCommand('insertText', false, text)
    }

    setTimeout(() => {
      const el = editableRef.value

      if (el) {
        searchInput.value = clearText(el.textContent ?? '')
      }

      applyHighlight()
    }, 0)
  }

  function syncFromExternal(): void {
    if (!shouldHighlight) {
      return
    }

    const el = editableRef.value

    if (!el) {
      return
    }

    const externalValue = searchHighlightedInputFormatted.value
    const currentText = clearText(el.textContent ?? '')

    if (currentText === externalValue) {
      return
    }

    const isElementFocused = document.activeElement === el
    let caretPos = 0

    if (isElementFocused) {
      caretPos = getCaretOffset(el)
    }

    const fragment = buildHighlightedHTML(externalValue)
    el.innerHTML = ''
    el.appendChild(fragment)

    if (isElementFocused) {
      setCursor(el, caretPos)
    }
  }

  watch(searchHighlightedInputFormatted, () => {
    syncFromExternal()
  }, { immediate: true })

  return {
    onKeyup,
    onPaste,
    syncFromExternal,
    applyHighlight,
  }
}
