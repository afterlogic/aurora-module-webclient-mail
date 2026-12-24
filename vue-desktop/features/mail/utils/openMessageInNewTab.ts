import { queryClient } from '@/api-client'
import { buildComposeNewTabUrl } from '@/features/mail-compose/utils/isComposeNewTab'

import { UNIFIED_INBOX_FULL_NAME } from '../config/folderTypes'
import { getAccountHash } from './accountHash'
import { buildMailboxHash } from './mailFolderLinks'
import { buildMessageLongUid, parseMessageLongUid } from './mailMessageLinks'
import {
  invalidateMailMessagesAfterFolderTransfer,
  removeMessageFromMailMessagesCacheForFolder,
} from './mailMessagesQueryCache'
import { openMessageTabWithData } from './messageNewTabData'
import { getMailAccountEmailById } from './unifiedMailboxLabels'

const MESSAGE_REMOVED_EVENT = 'aurora-mail-message-removed'

interface RemovedMessage {
  accountId: number
  folder: string
  uid: string
  destinationFolder: string
}

function updateMessageLists({ accountId, folder, uid, destinationFolder }: RemovedMessage): void {
  removeMessageFromMailMessagesCacheForFolder(queryClient, accountId, folder, uid)
  queryClient.removeQueries({
    queryKey: ['Mail', 'GetMessage', { AccountID: accountId, Folder: folder, Uid: uid }],
  })
  void invalidateMailMessagesAfterFolderTransfer(queryClient, accountId, destinationFolder, [folder])
  void queryClient.invalidateQueries({ queryKey: ['Mail', 'GetUnifiedMailboxMessages'] })
}

export function onMessageRemovedInPopup(onRemoved: (longUid: string) => void): () => void {
  const channel = new BroadcastChannel(MESSAGE_REMOVED_EVENT)
  channel.onmessage = ({ data }: MessageEvent<RemovedMessage>) => {
    const { accountId, folder, uid } = data
    onRemoved(buildMessageLongUid(accountId, folder, uid))
    updateMessageLists(data)
  }
  return () => channel.close()
}

export function notifyTabsOfRemovedMessage(message: RemovedMessage): void {
  const channel = new BroadcastChannel(MESSAGE_REMOVED_EVENT)
  channel.postMessage(message)
  channel.close()
}

export function openMessageInNewTab(options: {
  accountId: number
  accountEmail?: string
  folder: string
  longUid: string
  useUnifiedInboxFolder?: boolean
}): void {
  const { accountId, folder, longUid, useUnifiedInboxFolder = false } = options

  if (longUid === '') {
    return
  }

  const accountEmail = options.accountEmail ?? getMailAccountEmailById(accountId)

  if (accountEmail === '') {
    return
  }

  const accountHash = getAccountHash(accountId, accountEmail)
  const targetFolder = useUnifiedInboxFolder ? UNIFIED_INBOX_FULL_NAME : folder
  const hash = buildMailboxHash(accountHash, targetFolder, { uid: longUid })
  const url = buildComposeNewTabUrl(hash)

  const message = parseMessageLongUid(longUid)
  openMessageTabWithData(
    url,
    { AccountID: message.accountId, Folder: message.folder, Uid: message.uid },
    targetFolder,
  )?.focus()
}
