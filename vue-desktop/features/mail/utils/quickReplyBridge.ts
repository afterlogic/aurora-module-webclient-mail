export interface QuickReplyBridge {
  getReplyHtmlText: () => string
  getDraftUid: () => string
  clear: () => void
  saveBeforeSwitch: () => Promise<void>
}

let activeBridge: QuickReplyBridge | null = null

export function setQuickReplyBridge(bridge: QuickReplyBridge | null): void {
  activeBridge = bridge
}

export function getQuickReplyBridge(): QuickReplyBridge | null {
  return activeBridge
}
