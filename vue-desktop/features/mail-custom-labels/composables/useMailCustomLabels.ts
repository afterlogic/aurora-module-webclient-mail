import { useMailCustomLabelsStore } from '../stores/mailCustomLabels.store'
import type { MailCustomLabelInput } from '../types/mailCustomLabel'

export function useMailCustomLabels() {
  const store = useMailCustomLabelsStore()

  function setCustomLabel(
    messageLongUid: string,
    id: string,
    text: string,
    cssClass = '',
  ): void {
    store.setCustomLabel(messageLongUid, { id, text, cssClass })
  }

  function removeCustomLabel(messageLongUid: string, id: string): void {
    store.removeCustomLabel(messageLongUid, id)
  }

  function setCustomLabels(messageLongUid: string, labels: MailCustomLabelInput[]): void {
    const normalized = labels
      .map((label) => ({
        id: label.id,
        text: label.text,
        cssClass: label.cssClass ?? '',
      }))
      .filter((label) => label.id.trim() !== '' && label.text.trim() !== '')

    store.replaceCustomLabels(messageLongUid, normalized)
  }

  function clearCustomLabels(messageLongUid: string): void {
    store.clearCustomLabels(messageLongUid)
  }

  return {
    setCustomLabel,
    removeCustomLabel,
    setCustomLabels,
    clearCustomLabels,
  }
}
