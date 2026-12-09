const NON_CONTENT_SELECTOR = 'style, script, meta, link, title, head, xml, template'

/**
 * Office suites (LibreOffice, OpenOffice, MS Office) put `<style>` / `<meta>` blocks
 * into the clipboard HTML. Inserted as is, their CSS text shows up in the message body.
 * Returns the cleaned HTML, or null when nothing had to be removed.
 */
export function sanitizePastedHtml(html: string): string | null {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const junk = doc.querySelectorAll(NON_CONTENT_SELECTOR)

  if (junk.length === 0) {
    return null
  }

  junk.forEach((node) => node.remove())

  return doc.body.innerHTML
}
