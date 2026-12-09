import { computed, ref, watch, type Ref } from 'vue'

import type { MailMessage } from '../utils/mailMessage'

export function useMailMessageSelection(messages: Ref<MailMessage[]>) {
  const selectedUid = ref('')
  const checkedUids = ref<Set<string>>(new Set())
  const lastClickedIndex = ref<number | null>(null)

  watch(
    messages,
    (nextMessages) => {
      const availableUids = new Set(nextMessages.map((message) => message.longUid))

      if (
        selectedUid.value &&
        nextMessages.length > 0 &&
        !availableUids.has(selectedUid.value)
      ) {
        selectedUid.value = ''
      }

      const nextChecked = new Set(
        [...checkedUids.value].filter((uid) => availableUids.has(uid)),
      )

      if (nextChecked.size !== checkedUids.value.size) {
        checkedUids.value = nextChecked
      }
    },
    { deep: true },
  )

  const checkAll = computed({
    get: () => checkedUids.value.size > 0,
    set: (value: boolean) => {
      if (!value) {
        checkedUids.value = new Set()
        return
      }

      checkedUids.value = new Set(messages.value.map((message) => message.longUid))
    },
  })

  const checkAllIncomplete = computed(() => {
    const total = messages.value.length
    const checkedCount = messages.value.filter((message) => checkedUids.value.has(message.longUid))
      .length

    return checkedCount > 0 && checkedCount < total
  })

  function toggleChecked(longUid: string): void {
    const next = new Set(checkedUids.value)

    if (next.has(longUid)) {
      next.delete(longUid)
    } else {
      next.add(longUid)
    }

    checkedUids.value = next
  }

  function selectMessage(longUid: string): void {
    selectedUid.value = longUid
  }

  function handleRowClick(
    longUid: string,
    index: number,
    event: MouseEvent,
  ): void {
    if (event.ctrlKey || event.metaKey) {
      toggleChecked(longUid)
      return
    }

    if (event.shiftKey && lastClickedIndex.value != null) {
      const start = Math.min(lastClickedIndex.value, index)
      const end = Math.max(lastClickedIndex.value, index)
      const anchorItem = messages.value[lastClickedIndex.value]
      const shouldCheck = anchorItem ? !checkedUids.value.has(anchorItem.longUid) : true
      const next = new Set(checkedUids.value)

      for (let i = start; i <= end; i += 1) {
        const item = messages.value[i]

        if (!item) {
          continue
        }

        if (shouldCheck) {
          next.add(item.longUid)
        } else {
          next.delete(item.longUid)
        }
      }

      checkedUids.value = next
      return
    }

    lastClickedIndex.value = index
    selectMessage(longUid)
  }

  function clearChecked(): void {
    checkedUids.value = new Set()
  }

  return {
    selectedUid,
    checkedUids,
    checkAll,
    checkAllIncomplete,
    toggleChecked,
    selectMessage,
    handleRowClick,
    clearChecked,
  }
}
