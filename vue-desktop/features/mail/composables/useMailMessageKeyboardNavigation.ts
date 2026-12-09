import { nextTick, onMounted, onUnmounted, type Ref } from 'vue'

import { useModalStore } from '@/commons/store/modal.store'

import type { MailMessageListItemView } from '../utils/mailMessage'

interface KeyboardNavigationDeps {
  messages: Ref<MailMessageListItemView[]>
  selectedUid: Ref<string>
  checkedUids: Ref<Set<string>>
  navigateToMessage: (longUid: string) => void
  onDelete: () => Promise<void>
  mailsPerPage: Ref<number>
}

function messageAt(
  msgs: MailMessageListItemView[],
  index: number,
): MailMessageListItemView | undefined {
  return msgs[index]
}

function isTextFieldFocused(): boolean {
  const el = document.activeElement

  if (!el) {
    return false
  }

  const tag = el.tagName

  if (tag === 'TEXTAREA' || tag === 'IFRAME') {
    return true
  }

  if (tag === 'INPUT') {
    const type = (el as HTMLInputElement).type.toLowerCase()

    return (
      type === 'text' ||
      type === 'password' ||
      type === 'email' ||
      type === 'search'
    )
  }

  if ((el as HTMLElement).contentEditable === 'true') {
    return true
  }

  return false
}

function scrollToSelected(): void {
  nextTick(() => {
    const el = document.querySelector('.message_list .item.selected') as HTMLElement | null

    el?.scrollIntoView({ block: 'nearest' })
  })
}

function findIndex(messages: MailMessageListItemView[], longUid: string): number {
  return messages.findIndex((entry) => entry.longUid === longUid)
}

export function useMailMessageKeyboardNavigation(deps: KeyboardNavigationDeps): void {
  const modalStore = useModalStore()

  function hasOpenModal(): boolean {
    return modalStore.stack.length > 0
  }

  function onKeydown(event: KeyboardEvent): void {
    if (isTextFieldFocused() || hasOpenModal()) {
      return
    }

    const msgs = deps.messages.value

    if (msgs.length === 0) {
      return
    }

    const uid = deps.selectedUid.value
    const index = findIndex(msgs, uid)
    const key = event.key
    const shift = event.shiftKey
    const ctrl = event.ctrlKey || event.metaKey

    if ((key === 'Delete' || key === 'Backspace') && !ctrl && !shift) {
      event.preventDefault()
      void deps.onDelete()
      return
    }

    if (key === 'Enter' && !ctrl) {
      if (uid) {
        event.preventDefault()
        deps.navigateToMessage(uid)
        scrollToSelected()
      }
      return
    }

    if (key === 'a' && ctrl && !event.altKey && !shift) {
      event.preventDefault()
      const next = new Set(msgs.map((entry) => entry.longUid))

      if (deps.checkedUids.value.size === next.size) {
        deps.checkedUids.value = new Set()
      } else {
        deps.checkedUids.value = next
      }
      return
    }

    if (key === 'ArrowDown') {
      event.preventDefault()
      handleArrowDown(msgs, index, uid, shift)
      return
    }

    if (key === 'ArrowUp') {
      event.preventDefault()
      handleArrowUp(msgs, index, uid, shift)
      return
    }

    if (key === 'Home' || (key === 'ArrowUp' && ctrl)) {
      event.preventDefault()
      handleHome(msgs, index, uid, shift)
      return
    }

    if (key === 'End' || (key === 'ArrowDown' && ctrl)) {
      event.preventDefault()
      handleEnd(msgs, index, uid, shift)
      return
    }

    if (key === 'PageDown') {
      event.preventDefault()
      handlePageDown(msgs, index, uid, shift)
      return
    }

    if (key === 'PageUp') {
      event.preventDefault()
      handlePageUp(msgs, index, uid, shift)
      return
    }
  }

  function handleArrowDown(
    msgs: MailMessageListItemView[],
    index: number,
    uid: string,
    shift: boolean,
  ): void {
    let targetIndex: number

    if (index === -1) {
      targetIndex = 0
    } else {
      targetIndex = Math.min(index + 1, msgs.length - 1)
    }

    if (shift && index !== -1 && uid) {
      const next = new Set(deps.checkedUids.value)

      if (next.has(uid)) {
        next.delete(uid)
      } else {
        next.add(uid)
      }

      deps.checkedUids.value = next
    }

    const target = messageAt(msgs, targetIndex)

    if (!target) {
      return
    }

    deps.navigateToMessage(target.longUid)
    scrollToSelected()
  }

  function handleArrowUp(
    msgs: MailMessageListItemView[],
    index: number,
    uid: string,
    shift: boolean,
  ): void {
    let targetIndex: number

    if (index === -1) {
      targetIndex = msgs.length - 1
    } else {
      targetIndex = Math.max(index - 1, 0)
    }

    if (shift && index !== -1 && uid) {
      const next = new Set(deps.checkedUids.value)

      if (next.has(uid)) {
        next.delete(uid)
      } else {
        next.add(uid)
      }

      deps.checkedUids.value = next
    }

    const target = messageAt(msgs, targetIndex)

    if (!target) {
      return
    }

    deps.navigateToMessage(target.longUid)
    scrollToSelected()
  }

  function handleHome(
    msgs: MailMessageListItemView[],
    index: number,
    uid: string,
    shift: boolean,
  ): void {
    const firstMessage = messageAt(msgs, 0)

    if (!firstMessage) {
      return
    }

    const firstUid = firstMessage.longUid

    if (shift && index !== -1 && uid) {
      const shouldCheck = !deps.checkedUids.value.has(uid)
      const next = new Set(deps.checkedUids.value)

      for (let i = 0; i <= index; i++) {
        const entry = msgs[i]

        if (!entry) {
          continue
        }

        if (shouldCheck) {
          next.add(entry.longUid)
        } else {
          next.delete(entry.longUid)
        }
      }

      deps.checkedUids.value = next
    }

    deps.navigateToMessage(firstUid)
    scrollToSelected()
  }

  function handleEnd(
    msgs: MailMessageListItemView[],
    index: number,
    uid: string,
    shift: boolean,
  ): void {
    const lastIndex = msgs.length - 1
    const lastMessage = messageAt(msgs, lastIndex)

    if (!lastMessage) {
      return
    }

    const lastUid = lastMessage.longUid

    if (shift && index !== -1 && uid) {
      const shouldCheck = !deps.checkedUids.value.has(uid)
      const next = new Set(deps.checkedUids.value)

      for (let i = index; i <= lastIndex; i++) {
        const entry = msgs[i]

        if (!entry) {
          continue
        }

        if (shouldCheck) {
          next.add(entry.longUid)
        } else {
          next.delete(entry.longUid)
        }
      }

      deps.checkedUids.value = next
    }

    deps.navigateToMessage(lastUid)
    scrollToSelected()
  }

  function handlePageDown(
    msgs: MailMessageListItemView[],
    index: number,
    uid: string,
    shift: boolean,
  ): void {
    const pageSize = deps.mailsPerPage.value || 20
    let targetIndex: number

    if (index === -1) {
      targetIndex = Math.min(pageSize - 1, msgs.length - 1)
    } else {
      targetIndex = Math.min(index + pageSize, msgs.length - 1)
    }

    if (shift && index !== -1 && uid) {
      const shouldCheck = !deps.checkedUids.value.has(uid)
      const next = new Set(deps.checkedUids.value)

      for (let i = index; i <= targetIndex; i++) {
        const entry = msgs[i]

        if (!entry) {
          continue
        }

        if (shouldCheck) {
          next.add(entry.longUid)
        } else {
          next.delete(entry.longUid)
        }
      }

      deps.checkedUids.value = next
    }

    const target = messageAt(msgs, targetIndex)

    if (!target) {
      return
    }

    deps.navigateToMessage(target.longUid)
    scrollToSelected()
  }

  function handlePageUp(
    msgs: MailMessageListItemView[],
    index: number,
    uid: string,
    shift: boolean,
  ): void {
    const pageSize = deps.mailsPerPage.value || 20
    let targetIndex: number

    if (index === -1) {
      targetIndex = Math.max(msgs.length - pageSize, 0)
    } else {
      targetIndex = Math.max(index - pageSize, 0)
    }

    if (shift && index !== -1 && uid) {
      const shouldCheck = !deps.checkedUids.value.has(uid)
      const next = new Set(deps.checkedUids.value)

      for (let i = targetIndex; i <= index; i++) {
        const entry = msgs[i]

        if (!entry) {
          continue
        }

        if (shouldCheck) {
          next.add(entry.longUid)
        } else {
          next.delete(entry.longUid)
        }
      }

      deps.checkedUids.value = next
    }

    const target = messageAt(msgs, targetIndex)

    if (!target) {
      return
    }

    deps.navigateToMessage(target.longUid)
    scrollToSelected()
  }

  onMounted(() => {
    document.addEventListener('keydown', onKeydown)
  })

  onUnmounted(() => {
    document.removeEventListener('keydown', onKeydown)
  })
}
