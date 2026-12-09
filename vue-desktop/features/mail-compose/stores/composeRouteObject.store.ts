import { defineStore } from 'pinia'
import { ref } from 'vue'

import type { MailMessageFull } from '@/features/mail/utils/mailMessageFull'

import type { ComposeAttachmentRouteItem, ComposeRouteData } from '../types/composeRouteData'

/**
 * Holds in-memory route objects for `data`, `attachments`, and `eml` compose routes.
 * Legacy passes these via Routing.goDirectly rather than URL segments.
 */
export const useComposeRouteObjectStore = defineStore('composeRouteObject', () => {
  const pendingData = ref<ComposeRouteData | null>(null)
  const pendingAttachments = ref<ComposeAttachmentRouteItem[] | null>(null)
  const pendingEmlMessage = ref<MailMessageFull | null>(null)

  function setPendingData(data: ComposeRouteData): void {
    pendingData.value = data
  }

  function consumePendingData(): ComposeRouteData | null {
    const data = pendingData.value
    pendingData.value = null
    return data
  }

  function setPendingAttachments(files: ComposeAttachmentRouteItem[]): void {
    pendingAttachments.value = files
  }

  function consumePendingAttachments(): ComposeAttachmentRouteItem[] | null {
    const files = pendingAttachments.value
    pendingAttachments.value = null
    return files
  }

  function setPendingEmlMessage(message: MailMessageFull): void {
    pendingEmlMessage.value = message
  }

  function consumePendingEmlMessage(): MailMessageFull | null {
    const message = pendingEmlMessage.value
    pendingEmlMessage.value = null
    return message
  }

  return {
    setPendingData,
    consumePendingData,
    setPendingAttachments,
    consumePendingAttachments,
    setPendingEmlMessage,
    consumePendingEmlMessage,
  }
})
