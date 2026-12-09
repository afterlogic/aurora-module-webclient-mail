/** Response shape from GetClientFileResponse (SaveContactAsTempFile, etc.). */
export interface ComposeUploadedFile {
  Name?: string
  FileName?: string
  TempName?: string
  MimeType?: string
  Size?: number
  Hash?: string
  ThumbnailUrl?: string
  Actions?: {
    view?: {
      url?: string
    }
    download?: {
      url?: string
    }
  }
}
