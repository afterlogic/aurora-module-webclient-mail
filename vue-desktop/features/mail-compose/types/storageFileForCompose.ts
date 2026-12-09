/** File reference passed from FilesWebclient to compose (SaveFilesAsTempFiles). */
export interface StorageFileForCompose {
  Storage: string
  Path: string
  Name: string
  IsEncrypted?: boolean
}
