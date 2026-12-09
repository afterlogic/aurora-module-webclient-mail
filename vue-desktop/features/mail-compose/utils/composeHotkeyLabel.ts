function isMacPlatform(): boolean {
  return navigator.platform.toUpperCase().includes('MAC')
}

export function getComposeModifierKeyLabel(): string {
  return isMacPlatform() ? 'Cmd' : 'Ctrl'
}

export function getComposeSaveHotkeyLabel(): string {
  return `${getComposeModifierKeyLabel()}+S`
}

export function getComposeSendHotkeyLabel(allowQuickSendOnCompose = false): string {
  if (!allowQuickSendOnCompose) {
    return ''
  }

  return `${getComposeModifierKeyLabel()}+Enter`
}

export function formatComposeHotkeyLabel(key: string): string {
  return `${getComposeModifierKeyLabel()}+${key}`
}

export const COMPOSE_EDITOR_HOTKEYS = [
  { key: 'Z', labelKey: 'MAILWEBCLIENT/LABEL_UNDO_HOTKEY' },
  { key: 'Y', labelKey: 'MAILWEBCLIENT/LABEL_REDO_HOTKEY' },
  { key: 'K', labelKey: 'MAILWEBCLIENT/LABEL_LINK_HOTKEY' },
  { key: 'B', labelKey: 'MAILWEBCLIENT/LABEL_BOLD_HOTKEY' },
  { key: 'I', labelKey: 'MAILWEBCLIENT/LABEL_ITALIC_HOTKEY' },
  { key: 'U', labelKey: 'MAILWEBCLIENT/LABEL_UNDERLINE_HOTKEY' },
] as const

export function formatComposeActionTooltip(actionText: string, hotkeyLabel: string): string {
  if (hotkeyLabel === '') {
    return actionText
  }

  return `${actionText} (${hotkeyLabel})`
}
