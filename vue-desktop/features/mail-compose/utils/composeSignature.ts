import type { ComposeSenderOption } from '../types/sender'

import { isComposeBodyEffectivelyEmpty } from './composeText'

export const MESSAGE_ANCHOR_ATTR = 'data-anchor="message"'
export const SIGNATURE_ANCHOR_ATTR = 'data-anchor="signature"'
export const SIGNATURE_ANCHOR_CLASS = 'mail-compose-signature'
export const REPLY_TITLE_ANCHOR_ATTR = 'data-anchor="reply-title"'

function normalizeSignatureHtml(signature: string): string {
  if (signature.trim() === '') {
    return ''
  }

  if (signature.indexOf('<') === 0) {
    return signature
  }

  return `<div>${signature}</div>`
}

export function getClearSignature(sender: ComposeSenderOption | null): string {
  if (!sender || !sender.useSignature) {
    return ''
  }

  return normalizeSignatureHtml(sender.signature)
}

export function getSignatureHtml(clearSignature: string, withAnchor = false): string {
  if (clearSignature === '') {
    return ''
  }

  if (withAnchor) {
    return `<div class="${SIGNATURE_ANCHOR_CLASS}" ${SIGNATURE_ANCHOR_ATTR}>${clearSignature}</div>`
  }

  return `<div>${clearSignature}</div>`
}

function buildMessageAreaHtml(): string {
  return `<div ${MESSAGE_ANCHOR_ATTR}><br /></div>`
}

export function buildNewMessageBodyWithSignature(signatureHtml: string): string {
  const messageAreaHtml = buildMessageAreaHtml()

  if (signatureHtml === '') {
    return messageAreaHtml
  }

  return `${messageAreaHtml}<br /><br />${signatureHtml}<br />`
}

export function bodyHasSignatureAnchor(html: string): boolean {
  return html.includes('data-anchor="signature"')
}

export function applyNewMessageSignatureToBody(
  body: string,
  sender: ComposeSenderOption | null,
): { body: string; clearSignature: string } | null {
  const clearSignature = getClearSignature(sender)
  const signatureHtml = getSignatureHtml(clearSignature, true)

  if (signatureHtml === '' || !isComposeBodyEffectivelyEmpty(body) || bodyHasSignatureAnchor(body)) {
    return null
  }

  const bodyWithSignature = buildNewMessageBodyWithSignature(signatureHtml)

  return {
    body: bodyWithSignature,
    clearSignature,
  }
}

export function removeSignatureAnchorFromBody(html: string): string {
  return html.replace(/\s*data-anchor="signature"/g, '')
}

function extractClearSignatureContent(signature: string): string {
  if (signature === '') {
    return ''
  }

  const container = document.createElement('div')
  container.innerHTML = signature
  const fontWrapper = container.querySelector('div[data-crea="font-wrapper"]')

  return fontWrapper ? fontWrapper.innerHTML : signature
}

function wrapSignatureBlock(clearSignature: string): string {
  return `<br /><div class="${SIGNATURE_ANCHOR_CLASS}" ${SIGNATURE_ANCHOR_ATTR}>${clearSignature}</div><br />`
}

function findElementContainingText(root: ParentNode, text: string): Element | null {
  if (text === '') {
    return null
  }

  let matchedElement: Element | null = null
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT)
  let node: Node | null = walker.nextNode()

  while (node) {
    if (node instanceof Element && node.innerHTML.includes(text)) {
      matchedElement = node
    }

    node = walker.nextNode()
  }

  return matchedElement
}

function isInsideBlockquote(element: Element): boolean {
  return element.closest('blockquote') !== null
}

function insertSignatureBlock(
  container: Element,
  newClearSignature: string,
  before: Element | null,
): void {
  const temp = document.createElement('div')
  temp.innerHTML = wrapSignatureBlock(newClearSignature)
  const fragment = document.createDocumentFragment()

  while (temp.firstChild) {
    fragment.appendChild(temp.firstChild)
  }

  if (before?.parentNode) {
    before.parentNode.insertBefore(fragment, before)
    return
  }

  container.appendChild(fragment)
}

/**
 * Legacy parity with CCrea.changeSignatureContent / CHtmlEditorView.changeSignatureContent.
 * Replaces or inserts signature when the From sender changes without duplicating content.
 */
export function changeSignatureContent(
  body: string,
  newClearSignature: string,
  oldClearSignature: string,
): string {
  if (newClearSignature === oldClearSignature) {
    return body
  }

  const container = document.createElement('div')
  container.innerHTML = body

  const signatureAnchor = container.querySelector('div[data-anchor="signature"]')

  if (signatureAnchor) {
    const anchorHtml = signatureAnchor.innerHTML

    if (oldClearSignature === '') {
      signatureAnchor.innerHTML = anchorHtml + newClearSignature
    } else if (anchorHtml.includes(oldClearSignature)) {
      signatureAnchor.innerHTML = anchorHtml.replace(oldClearSignature, newClearSignature)
    } else if (anchorHtml.includes(newClearSignature)) {
      // New signature already present — do nothing.
    } else {
      const clearOld = extractClearSignatureContent(oldClearSignature)
      const clearNew = extractClearSignatureContent(newClearSignature)

      if (anchorHtml.includes(clearOld)) {
        signatureAnchor.innerHTML = anchorHtml.replace(clearOld, newClearSignature)
      } else if (anchorHtml.includes(clearNew)) {
        // New signature already present — do nothing.
      } else {
        signatureAnchor.innerHTML = anchorHtml + newClearSignature
      }
    }
  } else {
    let foundOldSignature = oldClearSignature
    let signatureContainer = findElementContainingText(container, foundOldSignature)

    if (!signatureContainer && oldClearSignature !== '') {
      const clearOld = extractClearSignatureContent(oldClearSignature)

      if (clearOld !== oldClearSignature) {
        foundOldSignature = clearOld
        signatureContainer = findElementContainingText(container, foundOldSignature)
      }
    }

    if (signatureContainer && !isInsideBlockquote(signatureContainer)) {
      signatureContainer.innerHTML = signatureContainer.innerHTML.replace(
        foundOldSignature,
        newClearSignature,
      )
    } else {
      let insertBefore: Element | null = container.querySelector('div[data-anchor="reply-title"]')

      if (insertBefore && isInsideBlockquote(insertBefore)) {
        insertBefore = container.querySelector('blockquote')
      }

      if (!insertBefore) {
        insertBefore = container.querySelector('blockquote')
      }

      insertSignatureBlock(container, newClearSignature, insertBefore)
    }
  }

  return container.innerHTML
}

/** Reply body: signature before quoted content (Stage 8 prep). */
export function buildReplyBodyWithSignature(
  clearSignature: string,
  replyTitleHtml: string,
  quotedHtml: string,
  withSignatureAnchor = true,
): string {
  const signatureHtml = getSignatureHtml(clearSignature, withSignatureAnchor)

  return `<br /><br />${signatureHtml}<br /><br /><div ${REPLY_TITLE_ANCHOR_ATTR}>${replyTitleHtml}</div><blockquote>${quotedHtml}</blockquote>`
}

/** Forward body: signature before quoted content (Stage 8 prep). */
export function buildForwardBodyWithSignature(
  clearSignature: string,
  forwardTitleHtml: string,
  messageHtml: string,
): string {
  const signatureHtml = getSignatureHtml(clearSignature, true)

  return `<br /><br />${signatureHtml}<br /><br /><div ${REPLY_TITLE_ANCHOR_ATTR}>${forwardTitleHtml}</div><br /><br />${messageHtml}`
}

/** @deprecated Use changeSignatureContent for From changes. */
export function replaceSignatureInBody(
  body: string,
  oldClearSignature: string,
  newClearSignature: string,
): string {
  return changeSignatureContent(body, newClearSignature, oldClearSignature)
}
