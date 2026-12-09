import type { Router } from 'vue-router'

import { queryClient } from '@/api-client'
import { getMailComposePath } from '@/features/mail-compose/config/hashModuleNames'
import { useConfirmAnotherMessageComposed } from '@/features/mail-compose/composables/useConfirmAnotherMessageComposed'
import { useComposeLifecycleStore } from '@/features/mail-compose/stores/composeLifecycle.store'
import { useComposePopupStore } from '@/features/mail-compose/stores/composePopup.store'
import { isComposeNewTab } from '@/features/mail-compose/utils/isComposeNewTab'
import { resolveComposeHostPath } from '@/features/mail-compose/utils/resolveComposeHostPath'
import { AnotherMessageComposedAnswer } from '@/features/mail-compose/types/composeLifecycle'
import { ComposeRouteType } from '@/features/mail-compose/config/replyTypes'
import {
  getComposeRouteSegments,
  parseComposeRouteSegments,
} from '@/features/mail-compose/utils/parseComposeRoute'
import { FolderType } from '@/features/mail/config/folderTypes'
import {
  buildMailComposeDraftHash,
  buildMailComposeReplyHash,
} from '@/features/mail-compose/utils/buildComposeLinks'
import {
  composeMessageWithAttachments,
  composeMessageWithData,
} from '@/features/mail-compose/utils/composePublicApi'
import { clearComposeLoadedMessageRouteKey } from '@/features/mail-compose/utils/composeMessageLoadState'
import type { ComposeRouteData, ComposeRouteFileItem } from '@/features/mail-compose/types/composeRouteData'
import { ReplyType, type ReplyTypeValue } from '@/features/mail-compose/config/replyTypes'
import type { MailFolder } from '@/features/mail/utils/mailFolder'

function composeHashToPath(hash: string): string {
  return hash.replace(/^#/, '/')
}

export function isComposeNavigationPath(path: string): boolean {
  return path === getMailComposePath() || path.startsWith(`${getMailComposePath()}/`)
}

function normalizeComposePath(path: string): string {
  if (path.startsWith('#')) {
    return path.replace(/^#/, '/')
  }

  return path
}

export function isOpeningSameDraft(
  targetPath: string,
  draftUid: string,
  draftFolder: string,
): boolean {
  if (draftUid === '') {
    return false
  }

  const segments = getComposeRouteSegments(normalizeComposePath(targetPath))
  const route = parseComposeRouteSegments(segments)

  return (
    route.routeType === ComposeRouteType.Drafts &&
    route.messageUid === draftUid &&
    route.messageFolderName === draftFolder
  )
}

export async function navigateToComposePath(router: Router, path: string): Promise<boolean> {
  const targetPath = normalizeComposePath(path)
  const lifecycleStore = useComposeLifecycleStore()
  const { confirmAnotherMessageComposed } = useConfirmAnotherMessageComposed()

  if (
    lifecycleStore.isVisible &&
    isComposeNavigationPath(targetPath) &&
    lifecycleStore.hasUnsavedChanges() &&
    !isOpeningSameDraft(
      targetPath,
      lifecycleStore.getDraftUid(),
      lifecycleStore.getDraftFolder(),
    )
  ) {
    lifecycleStore.setDisableAutosave(true)

    const answer = await confirmAnotherMessageComposed()

    switch (answer) {
      case AnotherMessageComposedAnswer.Discard:
        lifecycleStore.setIgnoreHasUnsavedChanges(true)
        break
      case AnotherMessageComposedAnswer.SaveAsDraft:
        if (lifecycleStore.hasUnsavedChanges()) {
          await lifecycleStore.autosaveDraft(false)
        }
        break
      case AnotherMessageComposedAnswer.Cancel:
        lifecycleStore.setDisableAutosave(false)
        return false
    }

    lifecycleStore.setDisableAutosave(false)
  }

  if (!isComposeNewTab()) {
    const hostPath = resolveComposeHostPath(router.currentRoute.value.path)
    useComposePopupStore().open(targetPath, hostPath)

    return true
  }

  await router.push(targetPath)

  return true
}

function invalidateCachedMailMessage(
  accountId: number,
  folder: string,
  uid: string,
): void {
  void queryClient.invalidateQueries({
    predicate: (query) => {
      if (query.queryKey[0] !== 'Mail' || query.queryKey[1] !== 'GetMessage') {
        return false
      }

      const parameters = query.queryKey[2]

      if (parameters == null || typeof parameters !== 'object') {
        return false
      }

      const record = parameters as Record<string, unknown>

      return (
        record.AccountID === accountId &&
        record.Folder === folder &&
        String(record.Uid ?? '') === uid
      )
    },
  })
}

export async function navigateToComposeReply(
  router: Router,
  replyType: ReplyTypeValue,
  accountId: number,
  accountEmail: string,
  folder: string,
  uid: string,
): Promise<boolean> {
  clearComposeLoadedMessageRouteKey()
  invalidateCachedMailMessage(accountId, folder, uid)

  const path = composeHashToPath(
    buildMailComposeReplyHash(replyType, accountId, accountEmail, folder, uid),
  )

  return navigateToComposePath(router, path)
}

export async function navigateToComposeDraft(
  router: Router,
  accountId: number,
  accountEmail: string,
  folder: string,
  uid: string,
): Promise<boolean> {
  const path = composeHashToPath(buildMailComposeDraftHash(accountId, accountEmail, folder, uid))

  return navigateToComposePath(router, path)
}

export function shouldOpenDraftInCompose(folder: MailFolder | null): boolean {
  if (!folder) {
    return false
  }

  return folder.type === FolderType.Drafts || folder.type === FolderType.Template
}

export async function navigateToComposeWithData(
  router: Router,
  data: ComposeRouteData,
  accountId?: number,
): Promise<boolean> {
  return composeMessageWithData(router, data, accountId)
}

export async function navigateToComposeWithAttachments(
  router: Router,
  files: ComposeRouteFileItem[],
  accountId?: number,
): Promise<boolean> {
  return composeMessageWithAttachments(router, files, accountId)
}

export { ReplyType }
