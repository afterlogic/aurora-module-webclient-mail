import { computed, type Ref } from 'vue'

import { SortOrder } from '@/features/mail/config/messageTypes'
import type { MailModuleSettings } from '@/commons/store'
import { useSettingsStore } from '@/commons/store'
import { useGetMailFoldersQuery } from '@/features/mail/queries/getFolders.query'
import {
  useGetMailMessagesByUidsQuery,
  useGetMailMessagesQuery,
} from '@/features/mail/queries/getMessages.query'
import { flattenMailFolders, parseMailFoldersResponse } from '@/features/mail/utils/parseMailFolders'
import { parseMailMessageResponse } from '@/features/mail/utils/parseMailMessage'

import { findComposeTemplateFolderFullName } from '../utils/composeTemplateFolder'

export interface ComposeTemplateOption {
  subject: string
  text: string
}

function findTemplateFolderFullName(
  accountId: number | null,
  allowTemplateFolders: boolean,
  foldersData: unknown,
  moduleSettings: MailModuleSettings,
): string {
  return findComposeTemplateFolderFullName(
    accountId,
    allowTemplateFolders,
    foldersData,
    moduleSettings,
  )
}

export function useComposeTemplates(accountId: Ref<number | null>) {
  const settingsStore = useSettingsStore()

  const foldersQuery = useGetMailFoldersQuery(accountId)

  const templateFolderFullName = computed(() =>
    findTemplateFolderFullName(
      accountId.value,
      settingsStore.composeEditorSettings.allowInsertTemplateOnCompose &&
        settingsStore.mailModuleSettings.allowTemplateFolders,
      foldersQuery.data.value,
      settingsStore.mailModuleSettings,
    ),
  )

  const listParams = computed(() => {
    const id = accountId.value
    const folder = templateFolderFullName.value

    if (
      id == null ||
      folder === '' ||
      !settingsStore.composeEditorSettings.allowInsertTemplateOnCompose
    ) {
      return null
    }

    return {
      AccountID: id,
      Folder: folder,
      Offset: 0,
      Limit: settingsStore.composeEditorSettings.maxTemplatesCountOnCompose,
      Search: '',
      Filters: '',
      UseThreading: false,
      SortBy: settingsStore.mailMessageListSettings.defaultSortBy,
      SortOrder: settingsStore.mailMessageListSettings.defaultSortOrder ?? SortOrder.Desc,
    }
  })

  const listQuery = useGetMailMessagesQuery(listParams)

  const templateUids = computed(() => {
    const raw = listQuery.data.value

    if (!raw || typeof raw !== 'object') {
      return []
    }

    const collection = (raw as Record<string, unknown>)['@Collection']

    if (!Array.isArray(collection)) {
      return []
    }

    return collection
      .map((entry) => {
        if (!entry || typeof entry !== 'object') {
          return ''
        }

        const uid = (entry as Record<string, unknown>).Uid

        return uid == null ? '' : String(uid)
      })
      .filter((uid) => uid !== '')
  })

  const bodiesParams = computed(() => {
    const id = accountId.value
    const folder = templateFolderFullName.value
    const uids = templateUids.value

    if (id == null || folder === '' || uids.length === 0) {
      return null
    }

    return {
      AccountID: id,
      Folder: folder,
      Uids: uids,
    }
  })

  const bodiesQuery = useGetMailMessagesByUidsQuery(bodiesParams)

  const templates = computed((): ComposeTemplateOption[] => {
    if (!settingsStore.composeEditorSettings.allowInsertTemplateOnCompose) {
      return []
    }

    const id = accountId.value
    const raw = bodiesQuery.data.value

    if (id == null || !raw || typeof raw !== 'object') {
      return []
    }

    const collection = (raw as Record<string, unknown>)['@Collection']

    if (!Array.isArray(collection)) {
      return []
    }

    const options: ComposeTemplateOption[] = []

    for (const entry of collection) {
      const message = parseMailMessageResponse(entry, id)

      if (!message || message.html.trim() === '') {
        continue
      }

      options.push({
        subject: message.subject,
        text: message.html,
      })
    }

    return options
  })

  return {
    templates,
    templateFolderFullName,
  }
}
