export {
  registerComposeToolbarController,
  registerComposeMessageRowController,
  registerComposeUploadAttachmentsController,
  registerComposeSendDropdownController,
} from './utils/composePluginRegistry'

export { registerComposePlugins } from './registerComposePlugins'

export {
  composeMessageWithData,
  composeMessageWithAttachments,
  composeMessageToAddresses,
  sendStorageFilesToComposeMessage,
  attachContactVCard,
  sendContactVCard,
  registerMailWebclientComposeApi,
} from './utils/composePublicApi'

export { onComposeMessageLoaded } from './utils/composeEvents'

export { registerComposeFilesSelector } from './utils/composeFilesIntegration'

export {
  registerFilesSendToComposeHandler,
  hasFilesSendToComposeHandler,
  invokeFilesSendToCompose,
} from './utils/composeFilesSendToMailIntegration'

export { sendStorageFilesToCompose } from './utils/composeFilesSendToMail'

export type {
  ComposeRouteData,
  ComposeRouteFileItem,
  ComposeAttachmentRouteItem,
} from './types/composeRouteData'
export type { ComposeUploadedFile } from './types/uploadedFile'
export type { StorageFileForCompose } from './types/storageFileForCompose'
export type {
  FilesSendToComposeContext,
  FilesSendToComposeHandler,
} from './utils/composeFilesSendToMailIntegration'
