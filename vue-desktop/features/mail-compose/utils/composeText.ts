export function isComposeBodyEffectivelyEmpty(html: string): boolean {
  const trimmed = html.trim()

  if (trimmed === '') {
    return true
  }

  const container = document.createElement('div')
  container.innerHTML = trimmed

  if (container.querySelector('[data-anchor="signature"]')) {
    return false
  }

  if (container.querySelector('[data-anchor="message"]')) {
    const messageAnchor = container.querySelector('[data-anchor="message"]')
    const messageText = (messageAnchor?.textContent ?? '')
      .replace(/\uFEFF/g, '')
      .replace(/\u00A0/g, ' ')
      .trim()

    if (messageText !== '') {
      return false
    }

    if (messageAnchor?.querySelector('img, table, blockquote, ul, ol, a[href]')) {
      return false
    }
  }

  const text = (container.textContent ?? '')
    .replace(/\uFEFF/g, '')
    .replace(/\u00A0/g, ' ')
    .trim()

  if (text !== '') {
    return false
  }

  return container.querySelector('img, table, blockquote, ul, ol, a[href]') == null
}

export function isHtmlText(text: string): boolean {
  return /<\/?[a-zA-Z-]+(?:\s|\s[^>]+|\S)?>/i.test(text)
}

export function plainToHtml(text = ''): string {
  let html = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
    .replaceAll('&gt;', ' &gt;')

  html = html.replaceAll(' &gt;', '&gt;')

  return html.replace(/\r/g, '').replace(/\n/g, '<br />')
}

export function htmlToPlain(html = ''): string {
  return html
    .replace(/([^>]{1})<div>/gi, '$1\n')
    .replace(/<style[^>]*>[^<]*<\/style>/gi, '\n')
    .replace(/<br *\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<\/div>/gi, '\n')
    .replace(/<a [^>]*href="([^"]*?)"[^>]*>(.*?)<\/a>/gi, '$2')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/\n+$/, '')
}
