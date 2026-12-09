export function getHtmlFromPlainText(plainText: string): string {
  return plainText
    .replace(/&/g, '&amp;')
    .replace(/>/g, '&gt;')
    .replace(/</g, '&lt;')
    .replace(/\r/g, '')
    .replace(/\n/g, '<br />')
}

export function buildQuickReplyHtmlText(plainText: string, fontFamily: string): string {
  return `<div style="font-family: ${fontFamily}; font-size: 16px">${getHtmlFromPlainText(plainText)}</div>`
}
