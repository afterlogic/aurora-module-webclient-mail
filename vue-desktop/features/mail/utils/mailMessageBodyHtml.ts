import { resolveWebclientActionUrl } from '@/commons/utils/resolveWebclientActionUrl'

import type { MailAttachment } from './mailAttachment'

const MAX_BODY_LENGTH = 5_000_000

function findAttachmentByCid(attachments: MailAttachment[], cid: string): MailAttachment | undefined {
  return attachments.find((attachment) => attachment.cid === cid)
}

function findAttachmentByContentLocation(
  attachments: MailAttachment[],
  location: string,
): MailAttachment | undefined {
  return attachments.find((attachment) => attachment.contentLocation === location)
}

function applyInlinePictures(
  root: ParentNode,
  attachments: MailAttachment[],
  foundedCids: string[],
): void {
  if (foundedCids.length === 0) {
    return
  }

  root.querySelectorAll('[data-x-src-cid]').forEach((element) => {
    const cid = element.getAttribute('data-x-src-cid') ?? ''
    const attachment = findAttachmentByCid(attachments, cid)

    if (attachment?.viewUrl) {
      element.setAttribute('src', attachment.viewUrl)
    }
  })

  root.querySelectorAll('[data-x-style-cid]').forEach((element) => {
    const styleName = element.getAttribute('data-x-style-cid-name') ?? ''
    const cid = element.getAttribute('data-x-style-cid') ?? ''
    const attachment = findAttachmentByCid(attachments, cid)

    if (!attachment?.viewUrl || styleName === '') {
      return
    }

    const currentStyle = (element.getAttribute('style') ?? '').trim()
    const separator = currentStyle === '' ? '' : (currentStyle.endsWith(';') ? ' ' : '; ')
    element.setAttribute(
      'style',
      `${currentStyle}${separator}${styleName}: url('${attachment.viewUrl}')`,
    )
  })
}

function applyContentLocationPictures(root: ParentNode, attachments: MailAttachment[]): void {
  root.querySelectorAll('[data-x-src-location]').forEach((element) => {
    const location = element.getAttribute('data-x-src-location') ?? ''
    const attachment =
      findAttachmentByContentLocation(attachments, location) ?? findAttachmentByCid(attachments, location)

    if (attachment?.viewUrl) {
      element.setAttribute('src', attachment.viewUrl)
    }
  })
}

export function applyExternalPictures(root: ParentNode): void {
  root.querySelectorAll('[data-x-src]').forEach((element) => {
    const src = element.getAttribute('data-x-src')

    if (src) {
      element.setAttribute('src', resolveWebclientActionUrl(src))
      element.removeAttribute('data-x-src')
    }
  })

  root.querySelectorAll('[data-x-style-url]').forEach((element) => {
    const styleAddition = element.getAttribute('data-x-style-url')

    if (!styleAddition) {
      return
    }

    const currentStyle = (element.getAttribute('style') ?? '').trim()
    const separator = currentStyle === '' ? '' : (currentStyle.endsWith(';') ? ' ' : '; ')
    element.setAttribute('style', `${currentStyle}${separator}${styleAddition}`)
    element.removeAttribute('data-x-style-url')
  })
}

export function buildMessageBodyHtml(options: {
  html: string
  isPlain: boolean
  attachments: MailAttachment[]
  foundedCids: string[]
  hasExternals: boolean
  showExternals: boolean
  safety: boolean
  inlineOnly?: boolean
}): string {
  const { html, isPlain, attachments, foundedCids, hasExternals, showExternals, safety, inlineOnly } =
    options

  if (html === '') {
    return ''
  }

  if (isPlain || html.length > MAX_BODY_LENGTH) {
    return html
  }

  const template = document.createElement('template')
  template.innerHTML = html
  const root = template.content

  applyInlinePictures(root, attachments, foundedCids)
  applyContentLocationPictures(root, attachments)

  if (!inlineOnly && (safety || showExternals || !hasExternals)) {
    applyExternalPictures(root)
  }

  const wrapper = document.createElement('div')
  wrapper.appendChild(root)

  return wrapper.innerHTML
}

export function htmlStartsWithBlockquote(html: string): boolean {
  const template = document.createElement('template')
  template.innerHTML = html.trim()

  const firstChild = template.content.firstElementChild

  return firstChild?.tagName.toLowerCase() === 'blockquote'
}

export interface BlockquoteToggleState {
  collapsed: boolean
}

export function setupBlockquoteToggles(
  container: HTMLElement,
  showQuotedText: string,
  hideQuotedText: string,
  initialStates: BlockquoteToggleState[] = [],
): void {
  const minHeightForHide = 120
  const hiddenHeight = 80
  let statusIndex = 0

  container.querySelectorAll('blockquote').forEach((blockquote) => {
    if (blockquote.parentElement?.closest('blockquote')) {
      return
    }

    if (blockquote.offsetHeight <= minHeightForHide) {
      return
    }

    blockquote.classList.add('blockquote_before_toggle')

    const contentWrapper = document.createElement('div')
    contentWrapper.className = 'blockquote_content'

    while (blockquote.firstChild) {
      contentWrapper.appendChild(blockquote.firstChild)
    }

    blockquote.appendChild(contentWrapper)

    const toggleButton = document.createElement('span')
    toggleButton.className = 'blockquote_toggle'
    toggleButton.textContent = showQuotedText
    blockquote.after(toggleButton)

    let hidden = true

    if (statusIndex < initialStates.length) {
      hidden = initialStates[statusIndex]?.collapsed ?? true
      statusIndex += 1
    }

    const applyState = (isHidden: boolean): void => {
      blockquote.style.height = isHidden ? `${hiddenHeight}px` : 'auto'
      blockquote.classList.toggle('collapsed', isHidden)
      toggleButton.textContent = isHidden ? showQuotedText : hideQuotedText
      hidden = isHidden
    }

    applyState(hidden)

    toggleButton.addEventListener('click', () => {
      applyState(!hidden)
    })
  })
}

export function collectBlockquoteStates(container: HTMLElement): BlockquoteToggleState[] {
  const states: BlockquoteToggleState[] = []

  container.querySelectorAll('blockquote.blockquote_before_toggle').forEach((blockquote) => {
    states.push({ collapsed: blockquote.classList.contains('collapsed') })
  })

  return states
}
