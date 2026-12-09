import { computed, ref, type ComputedRef, type Ref } from 'vue'

import { t } from '@/commons/i18n/i18n'
import { useSettingsStore } from '@/commons/store'
import { resolveWebclientActionUrl } from '@/commons/utils/resolveWebclientActionUrl'

import type { ComposeAttachment } from '../types/compose'
import { parseComposeAttachmentActions } from '../utils/composeAttachmentActions'
import { resolveComposeAttachmentViewUrl } from '../utils/composeAttachmentViewUrl'
import { showErrorIfImageUploadSizeLimit } from '../utils/imageUploadSizeLimit'
import { useUploadAttachmentMutation } from '../queries/uploadAttachment.mutation'
import { createUploadUid, getFileExtension, getNotInlineComposeAttachments } from '../utils/composeAttachments'
import { showErrorIfAttachmentSizeLimit } from '../utils/attachmentSizeLimit'
import { useSaveContactAsTempFileMutation } from '@/commons/queries/saveContactAsTempFile.mutation'

import { openComposeFilesSelector } from '../utils/composeFilesIntegration'
import { useGetFilesForUploadMutation } from '../queries/getFilesForUpload.mutation'
import type { FilesForUploadItem } from '../queries/getFilesForUpload.mutation'
import type { ComposeRouteFileItem } from '../types/composeRouteData'
import type { ComposeUploadedFile } from '../types/uploadedFile'
import {
  applyUploadedFileToComposeAttachment,
  createPendingContactVCardAttachment,
  getUploadedFileHash,
  getUploadedFileName,
  markContactVCardUploadError,
  parseUploadedFileToComposeAttachment,
} from '../utils/composeUploadedFile'

const MAX_CONCURRENT_UPLOADS = 2

interface PendingUpload {
  uploadUid: string
  file: File
  onComplete?: (attachment: ComposeAttachment) => void
}

export interface ComposeAttachmentsApi {
  attachments: Ref<ComposeAttachment[]>
  notInlineAttachments: ComputedRef<ComposeAttachment[]>
  notUploadedAttachments: ComputedRef<ComposeAttachment[]>
  allAttachmentsUploaded: ComputedRef<boolean>
  allowDragNDrop: Ref<boolean>
  uploaderDragOver: Ref<boolean>
  allowFiles: ComputedRef<boolean>
  addFilesFromList: (files: FileList | File[]) => void
  addInlineImageFile: (
    file: File,
    callbacks: {
      onReady: (payload: { uploadUid: string; viewUrl: string }) => void
      onError: (message: string) => void
    },
  ) => void
  removeAttachment: (uploadUid: string) => void
  onShowFilesPopupClick: () => void
  onDragEnter: () => void
  onDragLeave: () => void
  onDragOver: (event: DragEvent) => void
  onDrop: (event: DragEvent) => void
  setMessageUploadAttachmentsStarted: (started: boolean) => void
  uploadFilesFromStorage: (attachments: ComposeAttachment[]) => Promise<void>
  addUploadedAttachments: (files: ComposeUploadedFile[]) => void
  uploadContactVCard: (params: { UUID: string; FileName: string }) => Promise<void>
  onContactVCardUpload: (result: ComposeUploadedFile | null, fileName: string) => void
}

function resolveUploadMimeType(file: File): string {
  if (file.type !== '') {
    return file.type
  }

  if (getFileExtension(file.name) === 'eml') {
    return 'message/rfc822'
  }

  return ''
}

function createComposeAttachment(file: File, uploadUid: string): ComposeAttachment {
  return {
    uploadUid,
    tempName: '',
    fileName: file.name,
    mimeType: resolveUploadMimeType(file),
    size: file.size,
    hash: '',
    cid: uploadUid,
    contentLocation: '',
    uploadStarted: false,
    uploaded: false,
    uploadError: false,
    linked: false,
    inline: false,
    statusText: '',
    progressPercent: 0,
    visibleProgress: false,
    thumbnailUrl: '',
    viewUrl: '',
    downloadUrl: '',
  }
}

function isImageFile(file: File): boolean {
  if (file.type.startsWith('image/')) {
    return true
  }

  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  return ['jpg', 'jpeg', 'gif', 'tif', 'tiff', 'png', 'webp'].includes(extension)
}

function getAttachmentByUid(
  attachments: ComposeAttachment[],
  uploadUid: string,
): ComposeAttachment | undefined {
  return attachments.find((attachment) => attachment.uploadUid === uploadUid)
}

function resolveFilesForUploadViewUrl(item: FilesForUploadItem): string {
  if (typeof item.ViewUrl === 'string' && item.ViewUrl !== '') {
    return resolveComposeAttachmentViewUrl(item.ViewUrl)
  }

  return parseComposeAttachmentActions(item).viewUrl
}

function resolveFilesForUploadDownloadUrl(item: FilesForUploadItem): string {
  return parseComposeAttachmentActions(item).downloadUrl
}

export function useComposeAttachments(
  getAccountId: () => number | null,
  onBeforeAddFiles?: () => void,
): ComposeAttachmentsApi {
  const settingsStore = useSettingsStore()

  const attachments = ref<ComposeAttachment[]>([])
  const messageUploadAttachmentsStarted = ref(false)
  const allowDragNDrop = ref(
    typeof window !== 'undefined' && 'draggable' in document.createElement('span'),
  )
  const uploaderDragOver = ref(false)
  const dragDepth = ref(0)

  const abortControllers = new Map<string, AbortController>()
  const pendingUploads: PendingUpload[] = []
  let activeUploads = 0

  const notInlineAttachments = computed(() => getNotInlineComposeAttachments(attachments.value))

  const notUploadedAttachments = computed(() =>
    attachments.value.filter((attachment) => !attachment.uploaded),
  )

  const allAttachmentsUploaded = computed(
    () =>
      notUploadedAttachments.value.length === 0 && !messageUploadAttachmentsStarted.value,
  )

  const allowFiles = computed(() =>
    settingsStore.isClientModuleAvailable('FilesWebclient'),
  )
  const uploadAttachmentMutation = useUploadAttachmentMutation()
  const getFilesForUploadMutation = useGetFilesForUploadMutation()
  const saveContactAsTempFileMutation = useSaveContactAsTempFileMutation()

  function patchAttachment(
    uploadUid: string,
    patch: Partial<ComposeAttachment>,
  ): ComposeAttachment | undefined {
    const index = attachments.value.findIndex((entry) => entry.uploadUid === uploadUid)

    if (index < 0) {
      return undefined
    }

    const current = attachments.value[index]

    if (!current) {
      return undefined
    }

    const nextAttachment: ComposeAttachment = {
      ...current,
      ...patch,
    }

    attachments.value.splice(index, 1, nextAttachment)

    return nextAttachment
  }

  function markUploadStart(uploadUid: string): void {
    patchAttachment(uploadUid, {
      uploadStarted: true,
      uploaded: false,
      visibleProgress: true,
      progressPercent: 20,
      statusText: '',
      uploadError: false,
    })
  }

  function markUploadProgress(
    uploadUid: string,
    uploadedBytes: number,
    totalBytes: number,
  ): void {
    if (totalBytes <= 0) {
      return
    }

    patchAttachment(uploadUid, {
      progressPercent: Math.ceil((uploadedBytes / totalBytes) * 100),
      visibleProgress: true,
    })
  }

  function markUploadComplete(
    attachment: ComposeAttachment,
    result: {
      TempName: string
      Name?: string
      MimeType: string
      Size: number
      Hash: string
      ThumbnailUrl?: string
      ViewUrl?: string
      DownloadUrl?: string
    },
  ): void {
    const statusText = t('COREWEBCLIENT/REPORT_UPLOAD_COMPLETE')

    patchAttachment(attachment.uploadUid, {
      tempName: result.TempName,
      fileName: result.Name ?? attachment.fileName,
      mimeType: result.MimeType,
      size: result.Size,
      hash: result.Hash,
      thumbnailUrl: resolveWebclientActionUrl(
        result.ThumbnailUrl || attachment.thumbnailUrl,
      ),
      viewUrl: resolveComposeAttachmentViewUrl(result.ViewUrl || ''),
      downloadUrl: resolveComposeAttachmentViewUrl(result.DownloadUrl || ''),
      uploadStarted: false,
      uploaded: true,
      uploadError: false,
      progressPercent: 0,
      visibleProgress: false,
      statusText,
    })

    window.setTimeout(() => {
      const current = getAttachmentByUid(attachments.value, attachment.uploadUid)

      if (current?.statusText === statusText) {
        patchAttachment(attachment.uploadUid, { statusText: '' })
      }
    }, 3000)
  }

  function markUploadError(attachment: ComposeAttachment, message: string): void {
    patchAttachment(attachment.uploadUid, {
      uploadStarted: false,
      uploaded: true,
      uploadError: true,
      progressPercent: 0,
      visibleProgress: false,
      statusText: message,
    })
  }

  async function runUpload(pending: PendingUpload): Promise<void> {
    const accountId = getAccountId()

    if (accountId == null) {
      return
    }

    const attachment = getAttachmentByUid(attachments.value, pending.uploadUid)

    if (!attachment) {
      return
    }

    const abortController = new AbortController()
    abortControllers.set(pending.uploadUid, abortController)

    markUploadStart(pending.uploadUid)

    try {
      const result = await uploadAttachmentMutation.mutateAsync({
        AccountID: accountId,
        file: pending.file,
        signal: abortController.signal,
        onProgress: (uploadedBytes, totalBytes) => {
          markUploadProgress(pending.uploadUid, uploadedBytes, totalBytes)
        },
      })

      const completedAttachment = getAttachmentByUid(attachments.value, pending.uploadUid)

      if (!completedAttachment) {
        return
      }

      markUploadComplete(completedAttachment, result)
      pending.onComplete?.(completedAttachment)
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        attachments.value = attachments.value.filter(
          (entry) => entry.uploadUid !== pending.uploadUid,
        )
      } else {
        markUploadError(attachment, t('COREWEBCLIENT/ERROR_UPLOAD_UNKNOWN'))
        pending.onComplete?.(attachment)
      }
    } finally {
      abortControllers.delete(pending.uploadUid)
      activeUploads -= 1
      processUploadQueue()
    }
  }

  function processUploadQueue(): void {
    while (activeUploads < MAX_CONCURRENT_UPLOADS && pendingUploads.length > 0) {
      const nextUpload = pendingUploads.shift()

      if (!nextUpload) {
        return
      }

      activeUploads += 1
      void runUpload(nextUpload)
    }
  }

  function queueFileUpload(
    file: File,
    options: { inline?: boolean; onComplete?: (attachment: ComposeAttachment) => void } = {},
  ): string {
    const uploadUid = createUploadUid()
    const attachment = createComposeAttachment(file, uploadUid)

    if (options.inline) {
      attachment.linked = true
      attachment.inline = true
    }

    attachments.value.push(attachment)
    pendingUploads.push({
      uploadUid,
      file,
      onComplete: options.onComplete,
    })
    processUploadQueue()

    return uploadUid
  }

  function addFilesFromList(files: FileList | File[]): void {
    onBeforeAddFiles?.()

    const fileArray = Array.from(files)

    for (const file of fileArray) {
      if (showErrorIfAttachmentSizeLimit(file.name, file.size)) {
        continue
      }

      queueFileUpload(file)
    }
  }

  function addInlineImageFile(
    file: File,
    callbacks: {
      onReady: (payload: { uploadUid: string; viewUrl: string }) => void
      onError: (message: string) => void
    },
  ): void {
    if (!isImageFile(file)) {
      callbacks.onError(t('MAILWEBCLIENT/ERROR_NOT_IMAGE_CHOOSEN'))
      return
    }

    if (showErrorIfImageUploadSizeLimit(file.name, file.size)) {
      callbacks.onError(t('COREWEBCLIENT/ERROR_UPLOAD_SIZE'))
      return
    }

    queueFileUpload(file, {
      inline: true,
      onComplete: (attachment) => {
        if (attachment.uploadError || attachment.viewUrl === '') {
          callbacks.onError(t('COREWEBCLIENT/ERROR_UPLOAD_UNKNOWN'))
          return
        }

        callbacks.onReady({
          uploadUid: attachment.uploadUid,
          viewUrl: attachment.viewUrl,
        })
      },
    })
  }

  function removeAttachment(uploadUid: string): void {
    const abortController = abortControllers.get(uploadUid)

    if (abortController) {
      abortController.abort()
    }

    const pendingIndex = pendingUploads.findIndex((entry) => entry.uploadUid === uploadUid)

    if (pendingIndex >= 0) {
      pendingUploads.splice(pendingIndex, 1)
    }

    attachments.value = attachments.value.filter((attachment) => attachment.uploadUid !== uploadUid)
  }

  function onShowFilesPopupClick(): void {
    openComposeFilesSelector((files: ComposeRouteFileItem[]) => {
      const pendingAttachments = files.map(mapRouteFileToAttachment)

      if (pendingAttachments.length === 0) {
        return
      }

      onBeforeAddFiles?.()
      attachments.value.push(...pendingAttachments)
      void uploadFilesFromStorage(pendingAttachments)
    })
  }

  function mapRouteFileToAttachment(file: ComposeRouteFileItem): ComposeAttachment {
    const hash = getUploadedFileHash(file)
    const fileName = getUploadedFileName(file)
    const uploadUid = hash !== '' ? hash : createUploadUid()

    return {
      uploadUid,
      tempName: '',
      fileName,
      mimeType: '',
      size: 0,
      hash,
      cid: uploadUid,
      contentLocation: '',
      uploadStarted: true,
      uploaded: false,
      uploadError: false,
      linked: false,
      inline: false,
      statusText: '',
      progressPercent: 20,
      visibleProgress: true,
      thumbnailUrl: resolveWebclientActionUrl(file.thumbUrlInQueue ?? file.ThumbnailUrl ?? ''),
      viewUrl: '',
      downloadUrl: '',
    }
  }

  async function uploadFilesFromStorage(pendingAttachments: ComposeAttachment[]): Promise<void> {
    const uploadUids = pendingAttachments.map((attachment) => attachment.uploadUid)
    const hashes = pendingAttachments
      .map((attachment) => attachment.hash)
      .filter((hash) => hash !== '')

    if (hashes.length === 0) {
      for (const uploadUid of uploadUids) {
        const attachment = getAttachmentByUid(attachments.value, uploadUid)

        if (attachment) {
          markUploadError(attachment, t('COREWEBCLIENT/ERROR_UPLOAD_UNKNOWN'))
        }
      }

      return
    }

    for (const uploadUid of uploadUids) {
      patchAttachment(uploadUid, {
        uploadStarted: true,
        uploaded: false,
        uploadError: false,
        visibleProgress: true,
        progressPercent: 20,
        statusText: '',
      })
    }

    messageUploadAttachmentsStarted.value = true

    try {
      const result = await getFilesForUploadMutation.mutateAsync({ Hashes: hashes })

      for (const uploadUid of uploadUids) {
        const attachment = getAttachmentByUid(attachments.value, uploadUid)

        if (!attachment) {
          continue
        }

        const fileData = result.find((entry) => entry.Hash === attachment.hash)

        if (!fileData?.TempName) {
          markUploadError(attachment, t('COREWEBCLIENT/ERROR_UPLOAD_UNKNOWN'))
          continue
        }

        markUploadComplete(attachment, {
          TempName: fileData.TempName,
          Name: fileData.Name,
          MimeType: fileData.MimeType ?? attachment.mimeType,
          Size: fileData.Size ?? attachment.size,
          Hash: fileData.NewHash ?? fileData.Hash ?? attachment.hash,
          ThumbnailUrl: fileData.ThumbnailUrl ?? attachment.thumbnailUrl,
          ViewUrl: resolveFilesForUploadViewUrl(fileData),
          DownloadUrl: resolveFilesForUploadDownloadUrl(fileData),
        })
      }
    } catch {
      for (const uploadUid of uploadUids) {
        const attachment = getAttachmentByUid(attachments.value, uploadUid)

        if (attachment) {
          markUploadError(attachment, t('COREWEBCLIENT/ERROR_UPLOAD_UNKNOWN'))
        }
      }
    } finally {
      messageUploadAttachmentsStarted.value = false
    }
  }

  function onDragEnter(): void {
    if (!allowDragNDrop.value) {
      return
    }

    dragDepth.value += 1
    uploaderDragOver.value = true
  }

  function onDragLeave(): void {
    if (!allowDragNDrop.value) {
      return
    }

    dragDepth.value = Math.max(0, dragDepth.value - 1)

    if (dragDepth.value === 0) {
      uploaderDragOver.value = false
    }
  }

  function onDragOver(event: DragEvent): void {
    if (!allowDragNDrop.value) {
      return
    }

    event.preventDefault()

    uploaderDragOver.value = true

    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy'
    }
  }

  function addUploadedAttachments(files: ComposeUploadedFile[]): void {
    if (files.length === 0) {
      return
    }

    onBeforeAddFiles?.()

    const nextAttachments = files.map(parseUploadedFileToComposeAttachment)
    attachments.value.push(...nextAttachments)

    for (const attachment of nextAttachments) {
      window.setTimeout(() => {
        if (attachment.statusText === t('COREWEBCLIENT/REPORT_UPLOAD_COMPLETE')) {
          attachment.statusText = ''
        }
      }, 3000)
    }
  }

  function onContactVCardUpload(result: ComposeUploadedFile | null, fileName: string): void {
    messageUploadAttachmentsStarted.value = false

    const attachment = attachments.value.find(
      (entry) => entry.fileName === fileName && entry.uploadStarted && !entry.uploaded,
    )

    if (!attachment) {
      return
    }

    if (result) {
      applyUploadedFileToComposeAttachment(attachment, result)
      return
    }

    markContactVCardUploadError(attachment)
  }

  async function uploadContactVCard(params: { UUID: string; FileName: string }): Promise<void> {
    onBeforeAddFiles?.()

    const pendingAttachment = createPendingContactVCardAttachment(params.FileName)
    attachments.value.push(pendingAttachment)
    messageUploadAttachmentsStarted.value = true

    try {
      const result = await saveContactAsTempFileMutation.mutateAsync({
        UUID: params.UUID,
        FileName: params.FileName,
      })

      onContactVCardUpload(result, params.FileName)
    } catch {
      onContactVCardUpload(null, params.FileName)
    }
  }

  function onDrop(event: DragEvent): void {
    if (!allowDragNDrop.value) {
      return
    }

    event.preventDefault()
    dragDepth.value = 0
    uploaderDragOver.value = false

    const files = event.dataTransfer?.files

    if (files && files.length > 0) {
      addFilesFromList(files)
    }
  }

  return {
    attachments,
    notInlineAttachments,
    notUploadedAttachments,
    allAttachmentsUploaded,
    allowDragNDrop,
    uploaderDragOver,
    allowFiles,
    addFilesFromList,
    addInlineImageFile,
    removeAttachment,
    onShowFilesPopupClick,
    onDragEnter,
    onDragLeave,
    onDragOver,
    onDrop,
    setMessageUploadAttachmentsStarted: (started: boolean) => {
      messageUploadAttachmentsStarted.value = started
    },
    uploadFilesFromStorage,
    addUploadedAttachments,
    uploadContactVCard,
    onContactVCardUpload,
  }
}
