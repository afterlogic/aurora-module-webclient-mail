let folderCountsGeneration = 0
let pendingFolderCountChanges = 0

/** Local unseen/message edits that the server has not confirmed yet. */
export function beginFolderCountGeneration(): void {
  folderCountsGeneration += 1
  pendingFolderCountChanges += 1
}

/**
 * @returns whether every local count edit has finished and a server refresh
 * should be applied.
 */
export function finishFolderCountGeneration(): boolean {
  pendingFolderCountChanges = Math.max(0, pendingFolderCountChanges - 1)

  return pendingFolderCountChanges === 0
}

export function getFolderCountsGeneration(): number {
  return folderCountsGeneration
}

export function getPendingFolderCountChanges(): number {
  return pendingFolderCountChanges
}

export function isFolderCountsMethod(module: string, method: string): boolean {
  return (
    module === 'Mail' &&
    (method === 'GetRelevantFoldersInformation' ||
      method === 'GetUnifiedRelevantFoldersInformation')
  )
}
