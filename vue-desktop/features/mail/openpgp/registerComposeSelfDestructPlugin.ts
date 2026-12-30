import { getComposeActiveBridge } from '@/features/mail-compose/utils/composeActiveBridge'
import { registerComposeSendDropdownController } from '@/features/mail-compose/utils/composePluginRegistry'
import { isPgpSupported } from '@/features/openpgp/utils/isPgpSupported'

export function registerOpenPgpFilesComposePlugin(): void {
  if (!isPgpSupported()) {
    return
  }

  registerComposeSendDropdownController({
    id: 'OpenPgpFiles',
    labelKey: 'OPENPGPFILESWEBCLIENT/ACTION_SELF_DESTRUCT',
    isVisible: () =>
      getComposeActiveBridge()?.getSelfDestruct()?.showSelfDestructButton.value ?? false,
    isEnabled: () =>
      getComposeActiveBridge()?.getSelfDestruct()?.canOpenSelfDestruct.value ?? false,
    onClick: () => {
      void getComposeActiveBridge()?.getSelfDestruct()?.openSelfDestructPopup()
    },
  })
}
