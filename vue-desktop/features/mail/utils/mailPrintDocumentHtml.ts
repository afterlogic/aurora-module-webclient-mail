import { t } from '@/commons/i18n/i18n'
import { escapeHtml } from '@/commons/utils/escapeHtml'

export const PRINT_DOCUMENT_STYLES = [
  'pre{white-space:pre-wrap;word-wrap:break-word}',
  'blockquote{border-left:solid 2px #000;margin:4px 2px;padding-left:6px}',
  '.wm_print_document{padding-top:10px;max-width:800px}',
  '.wm_print{border-collapse:collapse;width:96%}',
  '.wm_print_title,.wm_print_value,.wm_print_body{padding:4px;border:solid #666;font:normal 11px Tahoma,Arial,Helvetica,sans-serif;text-align:left}',
  '.wm_print_title{border-width:0 1px 1px 0!important}',
  '.wm_print_value{border-width:0 0 1px 1px!important}',
  '.wm_print_body{border-width:1px 0 0 0!important}',
  // `>` is required (legacy 62969da) — without it nested div:first-child get padding-top.
  '.wm_print_body>div:first-child{display:block;max-width:800px;text-align:left;padding-top:10px}',
  'span.comma:first-child{display:none}',
].join('')

export function buildPrintDocumentHtml(
  from: string,
  to: string,
  cc: string,
  bcc: string,
  date: string,
  subject: string,
  attachments: string,
  bodyHtml: string,
): string {
  const rows: string[] = []

  rows.push(`<tr><td width="60px" class="wm_print_title">${escapeHtml(t('MAILWEBCLIENT/LABEL_FROM'))}:</td><td class="wm_print_value" colspan="2">${escapeHtml(from)}</td></tr>`)
  rows.push(`<tr><td class="wm_print_title">${escapeHtml(t('MAILWEBCLIENT/LABEL_TO'))}:</td><td class="wm_print_value" colspan="2">${escapeHtml(to)}</td></tr>`)

  if (cc !== '') {
    rows.push(`<tr><td class="wm_print_title">${escapeHtml(t('COREWEBCLIENT/LABEL_CC'))}:</td><td class="wm_print_value" colspan="2">${escapeHtml(cc)}</td></tr>`)
  }

  if (bcc !== '') {
    rows.push(`<tr><td class="wm_print_title">${escapeHtml(t('COREWEBCLIENT/LABEL_BCC'))}:</td><td class="wm_print_value" colspan="2">${escapeHtml(bcc)}</td></tr>`)
  }

  rows.push(`<tr><td class="wm_print_title">${escapeHtml(t('MAILWEBCLIENT/LABEL_DATE'))}:</td><td class="wm_print_value" colspan="2">${escapeHtml(date)}</td></tr>`)
  rows.push(`<tr><td class="wm_print_title">${escapeHtml(t('MAILWEBCLIENT/LABEL_SUBJECT'))}:</td><td class="wm_print_value" colspan="2">${escapeHtml(subject)}</td></tr>`)

  if (attachments !== '') {
    rows.push(`<tr><td class="wm_print_title">${escapeHtml(t('MAILWEBCLIENT/LABEL_ATTACHMENTS'))}:</td><td class="wm_print_value" colspan="2">${escapeHtml(attachments)}</td></tr>`)
  }

  rows.push(`<tr><td class="wm_print_body" colspan="3"><div>${bodyHtml}</div></td></tr>`)

  return [
    `<style>${PRINT_DOCUMENT_STYLES}</style>`,
    '<div align="center" class="wm_print_document">',
    '<table class="wm_print"><tbody>',
    ...rows,
    '</tbody></table>',
    '</div>',
  ].join('')
}

/**
 * Legacy print template is injected into a browser window as-is.
 * wkhtmltopdf needs a full HTML document with styles in <head>.
 */
export function buildPdfDocumentHtml(printDocumentHtml: string): string {
  const styleMatch = printDocumentHtml.match(/<style>([\s\S]*?)<\/style>/)
  const styles = styleMatch?.[1] ?? PRINT_DOCUMENT_STYLES
  const bodyContent = printDocumentHtml.replace(/<style>[\s\S]*?<\/style>/, '').trim()

  return [
    '<!DOCTYPE html>',
    '<html>',
    '<head>',
    '<meta charset="utf-8">',
    `<style>${styles}</style>`,
    '</head>',
    '<body>',
    bodyContent,
    '</body>',
    '</html>',
  ].join('')
}
