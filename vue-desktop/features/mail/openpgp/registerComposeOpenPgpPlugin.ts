import { normalizeSensitivity } from '@/features/mail-compose/config/sensitivity'
import { getComposeActiveBridge } from '@/features/mail-compose/utils/composeActiveBridge'
import { registerComposeToolbarController } from '@/features/mail-compose/utils/composePluginRegistry'
import { isPgpSupported } from '@/features/openpgp/utils/isPgpSupported'

interface OpenPgpMainTabState {
  Secured?: boolean
  Encrypted?: boolean
  FromDrafts?: boolean
}

export function registerOpenPgpComposePlugin(): void {
  if (!isPgpSupported()) {
    return
  }

  registerComposeToolbarController({
    id: 'OpenPgp',
    doAfterPopulatingMessage: (params) => {
      getComposeActiveBridge()?.getOpenPgp()?.applyFromPopulatedMessage({
        isDraft: params.isDraft,
        isPlain: params.isPlain,
        rawText: params.rawText,
      })
    },
    doBeforeSave: (continueSaving) => {
      const openPgp = getComposeActiveBridge()?.getOpenPgp()

      if (!openPgp?.pgpSecured.value) {
        return false
      }

      void openPgp.confirmSaveEncryptedDraft().then((confirmed) => {
        if (confirmed) {
          continueSaving()
        }
      })

      return true
    },
    doAfterPreparingMainTabParameters: (params) => {
      const state = getComposeActiveBridge()?.getOpenPgp()?.getOpenPgpTransferState()

      if (!state) {
        return
      }

      params.OpenPgp = {
        Secured: state.secured,
        Encrypted: state.encrypted,
        FromDrafts: state.fromDrafts,
      }
    },
    doAfterApplyingMainTabParameters: (params) => {
      const openPgp = getComposeActiveBridge()?.getOpenPgp()
      const transferState = params.OpenPgp as OpenPgpMainTabState | undefined

      if (!openPgp || !transferState) {
        return
      }

      openPgp.applyOpenPgpTransferState({
        secured: Boolean(transferState.Secured),
        encrypted: Boolean(transferState.Encrypted),
        fromDrafts: Boolean(transferState.FromDrafts),
      })
    },
  })
}
