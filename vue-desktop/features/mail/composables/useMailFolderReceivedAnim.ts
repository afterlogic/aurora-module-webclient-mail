import { ref } from 'vue'

const receivedAnimFolderKeys = ref(new Set<string>())

export function triggerFolderReceivedAnim(folderKey: string): void {
  const next = new Set(receivedAnimFolderKeys.value)
  next.add(folderKey)
  receivedAnimFolderKeys.value = next

  window.setTimeout(() => {
    const updated = new Set(receivedAnimFolderKeys.value)
    updated.delete(folderKey)
    receivedAnimFolderKeys.value = updated
  }, 500)
}

export function useMailFolderReceivedAnim() {
  function isFolderReceivedAnim(folderKey: string): boolean {
    return receivedAnimFolderKeys.value.has(folderKey)
  }

  return {
    receivedAnimFolderKeys,
    triggerFolderReceivedAnim,
    isFolderReceivedAnim,
  }
}
