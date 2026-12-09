import type { Router } from 'vue-router'

import type { StorageFileForCompose } from '../types/storageFileForCompose'
import { sendStorageFilesToCompose } from './composeFilesSendToMail'

export interface FilesSendToComposeContext {
  router: Router
  accountId?: number
}

export type FilesSendToComposeHandler = (
  context: FilesSendToComposeContext,
  files: StorageFileForCompose[],
) => Promise<boolean>

let filesSendToComposeHandler: FilesSendToComposeHandler | null = null

export function registerFilesSendToComposeHandler(handler: FilesSendToComposeHandler): () => void {
  filesSendToComposeHandler = handler

  return () => {
    if (filesSendToComposeHandler === handler) {
      filesSendToComposeHandler = null
    }
  }
}

export function hasFilesSendToComposeHandler(): boolean {
  return filesSendToComposeHandler != null
}

export async function invokeFilesSendToCompose(
  context: FilesSendToComposeContext,
  files: StorageFileForCompose[],
): Promise<boolean> {
  if (files.length === 0) {
    return false
  }

  if (filesSendToComposeHandler) {
    return filesSendToComposeHandler(context, files)
  }

  return sendStorageFilesToCompose(context.router, files, context.accountId)
}
