import { computed, ref, watch, type Ref } from 'vue'

import { FolderType } from '../config/folderTypes'
import {
  useGetMailMessagesByUidsQuery,
  type GetMailMessagesByUidsRequest,
} from '../queries/getMessages.query'
import { parseMailMessageListItem, type RawMessageListItem } from '../utils/parseMailMessages'
import type { MailFolder } from '../utils/mailFolder'
import type { MailMessage } from '../utils/mailMessage'
import {
  isThreadingAllowedForList,
  type ThreadAnimationState,
} from '../utils/mailMessageThreads'

const THREAD_SHOW_STAGGER_MS = 50
const THREAD_COLLAPSE_MS = 500

export function useMailMessageThreads(
  messages: Ref<MailMessage[]>,
  currentFolder: Ref<MailFolder | null>,
  options: Ref<{
    useThreading: boolean
    search: string
    filters: string
    accountId: number | null
    accountEmail: string
    useMeRecipient: boolean
  }>,
) {
  const expandedThreadUids = ref<Set<string>>(new Set())
  const collapsingThreadUids = ref<Set<string>>(new Set())
  const threadChildrenByParentUid = ref<Record<string, MailMessage[]>>({})
  const threadAnimationByLongUid = ref<Record<string, ThreadAnimationState>>({})
  const threadRequest = ref<GetMailMessagesByUidsRequest | null>(null)

  const useThreading = computed(() => {
    const folder = currentFolder.value
    const opts = options.value

    if (!folder || opts.accountId == null) {
      return false
    }

    const folderWithoutThreads =
      folder.type === FolderType.Drafts ||
      folder.type === FolderType.Spam ||
      folder.type === FolderType.Trash

    return isThreadingAllowedForList(
      opts.useThreading,
      folderWithoutThreads,
      opts.search,
      opts.filters,
    )
  })

  const threadQuery = useGetMailMessagesByUidsQuery(threadRequest)

  function animateThreadChildren(
    parentUid: string,
    children: MailMessage[],
    previousChildUids: Set<string>,
  ): void {
    const nextAnimation = { ...threadAnimationByLongUid.value }
    let newChildIndex = 0

    for (const child of children) {
      if (previousChildUids.has(child.longUid)) {
        nextAnimation[child.longUid] = { show: true, hide: false }
        continue
      }

      nextAnimation[child.longUid] = { show: false, hide: false }
      const delay = THREAD_SHOW_STAGGER_MS * (newChildIndex + 1)
      const childUid = child.longUid

      setTimeout(() => {
        if (!expandedThreadUids.value.has(parentUid)) {
          return
        }

        threadAnimationByLongUid.value = {
          ...threadAnimationByLongUid.value,
          [childUid]: { show: true, hide: false },
        }
      }, delay)

      newChildIndex++
    }

    threadAnimationByLongUid.value = nextAnimation
  }

  function collapseThread(parentUid: string): void {
    const children = threadChildrenByParentUid.value[parentUid] ?? []

    if (children.length === 0) {
      const nextExpanded = new Set(expandedThreadUids.value)
      nextExpanded.delete(parentUid)
      expandedThreadUids.value = nextExpanded
      return
    }

    const nextAnimation = { ...threadAnimationByLongUid.value }

    for (const child of children) {
      nextAnimation[child.longUid] = { show: false, hide: true }
    }

    threadAnimationByLongUid.value = nextAnimation
    collapsingThreadUids.value = new Set([...collapsingThreadUids.value, parentUid])

    const nextExpanded = new Set(expandedThreadUids.value)
    nextExpanded.delete(parentUid)
    expandedThreadUids.value = nextExpanded

    setTimeout(() => {
      const nextCollapsing = new Set(collapsingThreadUids.value)
      nextCollapsing.delete(parentUid)
      collapsingThreadUids.value = nextCollapsing

      const cleanedAnimation = { ...threadAnimationByLongUid.value }

      for (const child of children) {
        delete cleanedAnimation[child.longUid]
      }

      threadAnimationByLongUid.value = cleanedAnimation
    }, THREAD_COLLAPSE_MS)
  }

  watch(
    () => threadQuery.data.value,
    (raw) => {
      const request = threadRequest.value

      if (!request || !raw || !request.parentUid) {
        return
      }

      const parentUid = request.parentUid
      const previousChildren = threadChildrenByParentUid.value[parentUid] ?? []
      const previousChildUids = new Set(previousChildren.map((child) => child.longUid))

      const collection = (raw as { '@Collection'?: unknown[] })['@Collection'] ?? []
      const folderType = currentFolder.value?.type ?? null

      const children = collection.map((item) =>
        parseMailMessageListItem(
          item as RawMessageListItem,
          request.AccountID,
          request.accountEmail || options.value.accountEmail,
          folderType,
          options.value.useMeRecipient,
          {
            threadPart: true,
            threadParentUid: parentUid,
            trustThreadInfo: false,
          },
        ),
      )

      threadChildrenByParentUid.value = {
        ...threadChildrenByParentUid.value,
        [parentUid]: children,
      }

      animateThreadChildren(parentUid, children, previousChildUids)
      threadRequest.value = null
    },
  )

  watch(
    [
      () => options.value.accountId,
      () => options.value.search,
      () => options.value.filters,
      () => currentFolder.value?.fullName,
    ],
    () => {
      threadRequest.value = null
      expandedThreadUids.value = new Set()
      collapsingThreadUids.value = new Set()
      threadChildrenByParentUid.value = {}
      threadAnimationByLongUid.value = {}
    },
  )

  function loadThreadChildren(parent: MailMessage): void {
    const opts = options.value

    if (opts.accountId == null || parent.threadUids.length === 0) {
      return
    }

    const uidsToLoad = parent.threadUids
      .slice(0, parent.threadCountForLoad)
      .map((uid) => String(uid))
      .filter((uid) => uid !== parent.uid)

    if (uidsToLoad.length === 0) {
      return
    }

    threadRequest.value = {
      AccountID: parent.accountId,
      Folder: parent.folder,
      Uids: uidsToLoad,
      parentUid: parent.longUid,
      accountEmail: parent.accountEmail,
    }
  }

  function toggleThread(parent: MailMessage): void {
    if (expandedThreadUids.value.has(parent.longUid)) {
      collapseThread(parent.longUid)
      return
    }

    expandedThreadUids.value = new Set([...expandedThreadUids.value, parent.longUid])
    loadThreadChildren(parent)
  }

  function loadMoreThreadMessages(parent: MailMessage): void {
    parent.threadCountForLoad += 5
    loadThreadChildren(parent)
  }

  const visibleThreadChildrenByParentUid = computed(() => {
    const visible: Record<string, MailMessage[]> = {}
    for (const parent of messages.value) {
      const children = threadChildrenByParentUid.value[parent.longUid]
      if (children) {
        const currentUids = new Set(parent.threadUids)
        visible[parent.longUid] = children.filter((child) => currentUids.has(child.uid))
      }
    }
    return visible
  })

  return {
    useThreading,
    expandedThreadUids,
    collapsingThreadUids,
    threadChildrenByParentUid: visibleThreadChildrenByParentUid,
    threadAnimationByLongUid,
    toggleThread,
    loadMoreThreadMessages,
    threadLoadingParentUid: computed(() => threadRequest.value?.parentUid ?? ''),
  }
}
