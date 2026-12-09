import { t } from '@/commons/i18n/i18n'

import type { MailMessage, MailMessageListItemView } from './mailMessage'

export interface ThreadAnimationState {
  show: boolean
  hide: boolean
}

export function getThreadCountHint(
  threadCount: number,
  threadOpened: boolean,
  threadUnreadCount: number,
): string {
  if (threadCount <= 0) {
    return ''
  }

  if (threadOpened) {
    return t('MAILWEBCLIENT/ACTION_FOLD_THREAD')
  }

  if (threadUnreadCount > 0) {
    return t(
      'MAILWEBCLIENT/ACTION_UNFOLD_THREAD_WITH_UNREAD',
      undefined,
      undefined,
      threadUnreadCount,
    )
  }

  return t('MAILWEBCLIENT/ACTION_UNFOLD_THREAD')
}

export function computeThreadData(children: MailMessage[]): {
  threadUnreadCount: number
  partialFlagged: boolean
} {
  let threadUnreadCount = 0
  let partialFlagged = false

  for (const child of children) {
    if (!child.seen) {
      threadUnreadCount++
    }

    if (child.flagged) {
      partialFlagged = true
    }
  }

  return { threadUnreadCount, partialFlagged }
}

export function isThreadingAllowedForList(
  useThreading: boolean,
  folderWithoutThreads: boolean,
  search: string,
  filters: string,
): boolean {
  return useThreading && !folderWithoutThreads && search === '' && filters === ''
}

export function flattenMessagesWithThreads(
  messages: MailMessage[],
  expandedThreadUids: Set<string>,
  collapsingThreadUids: Set<string>,
  threadChildrenByParentUid: Record<string, MailMessage[]>,
  threadAnimationByLongUid: Record<string, ThreadAnimationState>,
): MailMessage[] {
  const result: MailMessage[] = []

  for (const message of messages) {
    if (message.threadPart) {
      continue
    }

    result.push(message)

    if (message.threadUids.length === 0) {
      continue
    }

    const isExpanded = expandedThreadUids.has(message.longUid)
    const isCollapsing = collapsingThreadUids.has(message.longUid)

    if (!isExpanded && !isCollapsing) {
      continue
    }

    const children = threadChildrenByParentUid[message.longUid] ?? []

    for (const child of children) {
      const animation = threadAnimationByLongUid[child.longUid]

      result.push({
        ...child,
        threadPart: true,
        threadParentUid: message.longUid,
        threadShowAnimation: animation?.show === true,
        threadHideAnimation: animation?.hide === true,
      })
    }
  }

  return result
}

export function attachSelectionState(
  messages: MailMessage[],
  selectedUid: string,
  checkedUids: Set<string>,
): MailMessageListItemView[] {
  return messages.map((message) => ({
    ...message,
    selected: message.longUid === selectedUid,
    checked: checkedUids.has(message.longUid),
  }))
}

export function getThreadCheckedUids(
  messages: MailMessage[],
  checkedUids: Set<string>,
): string[] {
  const result = new Set(checkedUids)

  for (const message of messages) {
    if (!checkedUids.has(message.longUid) || message.threadUids.length === 0) {
      continue
    }

    for (const threadUid of message.threadUids) {
      result.add(buildThreadChildLongUid(message, threadUid))
    }
  }

  return [...result]
}

function buildThreadChildLongUid(parent: MailMessage, threadUid: string): string {
  return `${parent.accountId}:${parent.folder}:${threadUid}`
}
