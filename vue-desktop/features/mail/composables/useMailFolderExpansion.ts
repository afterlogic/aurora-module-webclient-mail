import { computed, ref, watch, type Ref } from 'vue'

import { useSettingsStore } from '@/commons/store'

import type { MailFolder, MailFolderTree } from '../utils/mailFolder'
import {
  getInitialExpandedFolderNames,
  readExpandedFolderNames,
  toggleExpandedFolderName,
  writeExpandedFolderNames,
} from '../utils/mailFolderExpansionStorage'
import { countCollapsedSubfolderUnseen } from '../utils/mailFolderDisplay'
import { flattenMailFolders } from '../utils/parseMailFolders'

export function useMailFolderExpansion(
  accountId: Ref<number | null>,
  folderTree: Ref<MailFolderTree | null>,
) {
  const settingsStore = useSettingsStore()
  const expandedFolderFullNames = ref<Set<string>>(new Set())

  function applyExpandedState(folders: MailFolder[]): MailFolder[] {
    function walk(items: MailFolder[]): MailFolder[] {
      return items.map((folder) => {
        const expanded = expandedFolderFullNames.value.has(folder.fullName)
        const subfoldersMessagesCount = countCollapsedSubfolderUnseen(folder, expanded)

        return {
          ...folder,
          subfoldersMessagesCount,
          children: walk(folder.children),
        }
      })
    }

    return walk(folders)
  }

  watch(
    [accountId, folderTree],
    () => {
      const tree = folderTree.value
      const id = accountId.value

      if (!tree || id == null) {
        expandedFolderFullNames.value = new Set()
        return
      }

      const initialNames = getInitialExpandedFolderNames(
        id,
        tree.collection,
        settingsStore.mailModuleSettings.foldersExpandedByDefault,
      )

      expandedFolderFullNames.value = new Set(initialNames)
      writeExpandedFolderNames(
        id,
        readExpandedFolderNames(id).length > 0
          ? readExpandedFolderNames(id)
          : initialNames.map(
              (fullName) =>
                flattenMailFolders(tree.collection).find((folder) => folder.fullName === fullName)
                  ?.name ?? fullName,
            ),
      )
    },
    { immediate: true },
  )

  function isExpanded(folderFullName: string): boolean {
    return expandedFolderFullNames.value.has(folderFullName)
  }

  function toggleExpand(folder: MailFolder): void {
    const id = accountId.value

    if (id == null) {
      return
    }

    const nextExpanded = !expandedFolderFullNames.value.has(folder.fullName)
    const next = new Set(expandedFolderFullNames.value)

    if (nextExpanded) {
      next.add(folder.fullName)
    } else {
      next.delete(folder.fullName)
    }

    expandedFolderFullNames.value = next
    toggleExpandedFolderName(id, folder.fullName, folder.name, nextExpanded)
  }

  const foldersWithExpansion = computed(() => {
    const tree = folderTree.value

    if (!tree) {
      return []
    }

    return applyExpandedState(tree.collection)
  })

  return {
    expandedFolderFullNames,
    foldersWithExpansion,
    isExpanded,
    toggleExpand,
  }
}
