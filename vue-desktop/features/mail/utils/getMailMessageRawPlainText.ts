import type { MailMessageFull } from '@/features/mail/utils/mailMessageFull'

import { detectPgpMessage } from '@/features/openpgp/utils/detectPgpMessage'

function extractPlainFromHtml(html: string): string {
  if (html === '') {
    return ''
  }

  const template = document.createElement('template')
  template.innerHTML = html

  return template.content.textContent ?? ''
}

function normalizeLineEndings(text: string): string {
  return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
}

export function getMailMessageRawPlainText(message: MailMessageFull): string {
  if (message.plainRaw !== '') {
    return normalizeLineEndings(message.plainRaw)
  }

  if (message.plain !== '') {
    return normalizeLineEndings(extractPlainFromHtml(message.plain))
  }

  if (message.isPlain && message.html !== '') {
    return normalizeLineEndings(extractPlainFromHtml(message.html))
  }

  if (message.html !== '' && detectPgpMessage(message.html).secured) {
    return normalizeLineEndings(extractPlainFromHtml(message.html))
  }

  return ''
}
