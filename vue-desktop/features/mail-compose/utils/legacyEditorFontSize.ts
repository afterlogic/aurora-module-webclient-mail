const LEGACY_EDITOR_FONT_SIZES = [
  { inNumber: 1, inPixels: 10 },
  { inNumber: 2, inPixels: 13 },
  { inNumber: 3, inPixels: 16 },
  { inNumber: 4, inPixels: 18 },
  { inNumber: 5, inPixels: 24 },
  { inNumber: 6, inPixels: 32 },
  { inNumber: 7, inPixels: 48 },
] as const

/** Legacy parity with CCrea.convertFontSizeToPixels. */
export function legacyComposeFontSizeToPixels(fontSizeInNumber: number): string {
  let fontSizeInPixels = 0

  for (const size of LEGACY_EDITOR_FONT_SIZES) {
    if (fontSizeInPixels === 0 && fontSizeInNumber <= size.inNumber) {
      fontSizeInPixels = size.inPixels
    }
  }

  return fontSizeInPixels > 0 ? `${fontSizeInPixels}px` : '16px'
}
