import { showError } from '@/commons/composables/useReportPanel'
import { useSettingsStore } from '@/commons/store'
import { getFriendlySize } from '@/commons/utils/friendlySize'
import { t } from '@/commons/i18n/i18n'

export function showErrorIfAttachmentSizeLimit(fileName: string, sizeInBytes: number): boolean {
  const settingsStore = useSettingsStore()
  const limit = settingsStore.getNumber('CoreWebclient.AttachmentSizeLimit', 0)

  if (limit > 0 && sizeInBytes > limit) {
    showError(
      t('COREWEBCLIENT/ERROR_UPLOAD_SIZE_DETAILED', {
        FILENAME: fileName,
        MAXSIZE: getFriendlySize(limit),
      }),
      true,
    )

    return true
  }

  return false
}
