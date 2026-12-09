import { defineStore } from 'pinia'
import { computed, ref, toValue, type MaybeRefOrGetter } from 'vue'

import type { MailCustomLabel, MailCustomLabelInput } from '../types/mailCustomLabel'

function normalizeLabelInput(input: MailCustomLabelInput): MailCustomLabel | null {
  const id = input.id.trim()
  const text = input.text.trim()
  const cssClass = input.cssClass ?? ''

  if (id === '' || text === '') {
    return null
  }

  return {
    id,
    text,
    cssClass,
  }
}

export const useMailCustomLabelsStore = defineStore('mailCustomLabels', () => {
  const labelsByMessageUid = ref<Record<string, MailCustomLabel[]>>({})

  function getCustomLabelsForMessage(messageLongUid: string): MailCustomLabel[] {
    return labelsByMessageUid.value[messageLongUid] ?? []
  }

  function setCustomLabel(messageLongUid: string, input: MailCustomLabelInput): void {
    const label = normalizeLabelInput(input)

    if (!label) {
      return
    }

    const current = labelsByMessageUid.value[messageLongUid] ?? []
    const existingIndex = current.findIndex((entry) => entry.id === label.id)
    const next = [...current]

    if (existingIndex >= 0) {
      next[existingIndex] = label
    } else {
      next.push(label)
    }

    labelsByMessageUid.value = {
      ...labelsByMessageUid.value,
      [messageLongUid]: next,
    }
  }

  function removeCustomLabel(messageLongUid: string, labelId: string): void {
    const current = labelsByMessageUid.value[messageLongUid]

    if (!current || current.length === 0) {
      return
    }

    const next = current.filter((entry) => entry.id !== labelId)

    if (next.length === current.length) {
      return
    }

    labelsByMessageUid.value = {
      ...labelsByMessageUid.value,
      [messageLongUid]: next,
    }
  }

  function replaceCustomLabels(messageLongUid: string, labels: MailCustomLabel[]): void {
    labelsByMessageUid.value = {
      ...labelsByMessageUid.value,
      [messageLongUid]: [...labels],
    }
  }

  function clearCustomLabels(messageLongUid: string): void {
    if (!(messageLongUid in labelsByMessageUid.value)) {
      return
    }

    const next = { ...labelsByMessageUid.value }
    delete next[messageLongUid]
    labelsByMessageUid.value = next
  }

  function clearAllCustomLabels(): void {
    labelsByMessageUid.value = {}
  }

  return {
    labelsByMessageUid,
    getCustomLabelsForMessage,
    setCustomLabel,
    removeCustomLabel,
    replaceCustomLabels,
    clearCustomLabels,
    clearAllCustomLabels,
  }
})

export function useMailCustomLabelsForMessage(messageLongUid: MaybeRefOrGetter<string>) {
  const store = useMailCustomLabelsStore()

  return computed(() => store.getCustomLabelsForMessage(toValue(messageLongUid)))
}
