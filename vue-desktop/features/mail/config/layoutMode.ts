export const LayoutMode = {
  Vertical: 'vertical',
  Horizontal: 'horizontal',
  Separated: 'separated',
} as const

export type LayoutModeValue = (typeof LayoutMode)[keyof typeof LayoutMode]

const LAYOUT_MODE_VALUES = new Set<string>(Object.values(LayoutMode))

export function parseLayoutMode(value: unknown, defaultValue: LayoutModeValue): LayoutModeValue {
  if (typeof value === 'string' && LAYOUT_MODE_VALUES.has(value)) {
    return value as LayoutModeValue
  }

  return defaultValue
}
