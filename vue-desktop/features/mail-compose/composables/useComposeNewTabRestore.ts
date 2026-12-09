import { onMounted, ref, watch } from 'vue'

import { useComposeLifecycleStore } from '../stores/composeLifecycle.store'
import {
  consumeComposedMessageForNewTab,
  mapTransferAttachments,
} from '../utils/composeNewTabTransfer'
import { isComposeNewTab } from '../utils/isComposeNewTab'
import type { ComposeFormApi } from './useComposeForm'
import { useComposeMessageMeta } from './useComposeMessageMeta'
import { useComposeOpenPgp } from './useComposeOpenPgp'
import { useComposeSendSave } from './useComposeSendSave'

export function useComposeNewTabRestore(form: ComposeFormApi): void {
  const lifecycleStore = useComposeLifecycleStore()
  const meta = useComposeMessageMeta()
  const openPgp = useComposeOpenPgp()
  const { canSave, saveMessage, templateUid, draftUid, draftFolder } = useComposeSendSave()
  const needsSave = ref(false)

  watch([needsSave, canSave], ([pending, ready]) => {
    if (pending && ready) {
      needsSave.value = false
      void saveMessage({ autosave: true, waitResponse: true, showReport: false })
    }
  })

  onMounted(() => {
    if (!isComposeNewTab()) {
      return
    }

    const transferData = consumeComposedMessageForNewTab(window.name)

    if (!transferData) {
      return
    }

    form.applyLoadedMessage({
      to: transferData.to,
      cc: transferData.cc,
      bcc: transferData.bcc,
      subject: transferData.subject,
      body: transferData.body,
      isHtml: transferData.isHtml,
      attachments: mapTransferAttachments(transferData.attachments),
      visibleCc: transferData.cc !== '',
      visibleBcc: transferData.bcc !== '',
    })

    form.state.selectedImportance = transferData.selectedImportance
    form.state.selectedSensitivity = transferData.selectedSensitivity
    form.state.sendReadingConfirmation = transferData.sendReadingConfirmation
    form.focusedField.value = transferData.focusedField ?? ''

    if (transferData.plainTextMode) {
      form.setPlainTextMode()
    }

    if (transferData.openPgp) {
      openPgp.applyOpenPgpTransferState({
        secured: transferData.openPgp.secured,
        encrypted: transferData.openPgp.encrypted,
        fromDrafts: transferData.openPgp.fromDrafts,
      })
    }

    if (transferData.templateUid) {
      templateUid.value = transferData.templateUid
    }

    if (transferData.draftUid) {
      draftUid.value = transferData.draftUid
      draftFolder.value = transferData.draftFolder
    }

    if (transferData.selectedSenderId) {
      form.setSelectedSenderId(transferData.selectedSenderId)
    }

    meta.draftInfo.value = transferData.draftInfo
    meta.inReplyTo.value = transferData.inReplyTo
    meta.references.value = transferData.references
    form.setAttachments(mapTransferAttachments(transferData.attachments))
    form.whenEditorReady(() => {
      if (transferData.changedInPreviousWindow) {
        needsSave.value = true
      } else {
        lifecycleStore.commit()
      }
    })
  })
}
