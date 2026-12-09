import type { Router } from 'vue-router'

import { saveFilesAsTempFiles } from '@/commons/queries/saveFilesAsTempFiles.mutation'
import { useModal } from '@/commons/composables/useModal'
import { t } from '@/commons/i18n/i18n'
import { ModalDismissedError } from '@/commons/store/modal.types'
import { isClientModuleAvailable } from '@/commons/utils/settings'

import type { StorageFileForCompose } from '../types/storageFileForCompose'
import { composeMessageWithAttachments } from '../utils/composePublicApi'

function isParanoidEncryptionModuleEnabled(): boolean {
  return isClientModuleAvailable('CoreParanoidEncryptionWebclientPlugin')
}

function hasEncryptedFiles(files: StorageFileForCompose[]): boolean {
  return files.some((file) => file.IsEncrypted === true)
}

async function confirmSendEncryptedFiles(): Promise<boolean> {
  const modal = useModal()

  try {
    await modal.confirm({
      message: t('COREPARANOIDENCRYPTIONWEBCLIENTPLUGIN/ALERT_SEND_ENCRYPTED_FILES'),
    })
    return true
  } catch (error) {
    if (error instanceof ModalDismissedError) {
      return false
    }

    throw error
  }
}

export async function sendStorageFilesToCompose(
  router: Router,
  files: StorageFileForCompose[],
  accountId?: number,
): Promise<boolean> {
  if (files.length === 0) {
    return false
  }

  if (isParanoidEncryptionModuleEnabled() && hasEncryptedFiles(files)) {
    const confirmed = await confirmSendEncryptedFiles()

    if (!confirmed) {
      return false
    }
  }

  try {
    const uploadedFiles = await saveFilesAsTempFiles({ Files: files })

    if (uploadedFiles.length === 0) {
      return false
    }

    return composeMessageWithAttachments(router, uploadedFiles, accountId)
  } catch {
    return false
  }
}
