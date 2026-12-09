function replaceInlineImageWithBase64(
  sourceImage: HTMLImageElement,
  targetImage: HTMLImageElement,
): void {
  try {
    const canvas = document.createElement('canvas')
    const width = sourceImage.naturalWidth || sourceImage.width
    const height = sourceImage.naturalHeight || sourceImage.height

    if (width === 0 || height === 0) {
      return
    }

    canvas.width = width
    canvas.height = height

    const context = canvas.getContext('2d')

    if (!context) {
      return
    }

    context.drawImage(sourceImage, 0, 0)
    targetImage.src = canvas.toDataURL('image/png')
    targetImage.removeAttribute('data-x-src-cid')
    targetImage.removeAttribute('data-x-src')
    targetImage.removeAttribute('data-x-src-location')
  } catch {
    // Inline images from external origins cannot be converted to base64.
  }
}

function findLoadedSourceImage(
  targetImage: HTMLImageElement,
  sourceContainer: HTMLElement,
): HTMLImageElement | null {
  const cid = targetImage.getAttribute('data-x-src-cid')

  if (cid) {
    const byCid = sourceContainer.querySelector(`img[data-x-src-cid="${cid}"]`)

    if (byCid instanceof HTMLImageElement && byCid.naturalWidth > 0) {
      return byCid
    }
  }

  const src = targetImage.getAttribute('src')

  if (src) {
    for (const candidate of sourceContainer.querySelectorAll('img')) {
      if (!(candidate instanceof HTMLImageElement) || candidate.naturalWidth === 0) {
        continue
      }

      if (candidate.src === src || candidate.currentSrc === src || candidate.getAttribute('src') === src) {
        return candidate
      }
    }
  }

  return null
}

/**
 * Matches legacy getConvertedHtml():
 *   $(text).wrap('<p>').parent().html()
 *
 * For a single root element that returns the element's outerHTML (the temporary
 * <p> wrapper is not part of the result). Plain messages in legacy are stored as
 * '<div>' + plain + '</div>', so fragments without a single root are wrapped in
 * one <div> the same way — never one <p> per child (that creates huge gaps).
 */
export function wrapMessageBodyHtmlLikeLegacyPrint(bodyHtml: string): string {
  const trimmed = bodyHtml.trim()

  if (trimmed === '') {
    return ''
  }

  const container = document.createElement('div')
  container.innerHTML = trimmed

  const meaningfulChildren = [...container.childNodes].filter((node) => {
    if (node.nodeType === Node.ELEMENT_NODE) {
      return true
    }

    return node.nodeType === Node.TEXT_NODE && (node.textContent?.trim() ?? '') !== ''
  })

  if (meaningfulChildren.length === 0) {
    return ''
  }

  if (
    meaningfulChildren.length === 1 &&
    meaningfulChildren[0]?.nodeType === Node.ELEMENT_NODE
  ) {
    return (meaningfulChildren[0] as Element).outerHTML
  }

  return `<div>${trimmed}</div>`
}

/**
 * Converts rendered images to base64 so wkhtmltopdf can embed them without auth cookies.
 */
export function convertRenderedImagesToBase64ForPdf(
  html: string,
  sourceContainer: HTMLElement,
): string {
  const temp = document.createElement('div')

  temp.innerHTML = html

  temp.querySelectorAll('img').forEach((element) => {
    if (!(element instanceof HTMLImageElement)) {
      return
    }

    const sourceImage = findLoadedSourceImage(element, sourceContainer)

    if (sourceImage instanceof HTMLImageElement) {
      replaceInlineImageWithBase64(sourceImage, element)
    }
  })

  return temp.innerHTML
}

/**
 * Print uses getConvertedHtml() for body HTML.
 * PDF additionally embeds images as base64 from the rendered message pane.
 */
export function getPrintBodyHtmlForPdf(
  container: HTMLElement | null,
  fallbackBodyHtml: string,
): string {
  const wrappedBodyHtml = wrapMessageBodyHtmlLikeLegacyPrint(fallbackBodyHtml)

  if (!container) {
    return wrappedBodyHtml
  }

  return convertRenderedImagesToBase64ForPdf(wrappedBodyHtml, container)
}
