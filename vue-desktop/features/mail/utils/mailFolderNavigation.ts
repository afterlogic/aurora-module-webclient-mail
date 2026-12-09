export function shouldOpenFolderLinkInNewTab(event: MouseEvent): boolean {
  return event.ctrlKey || event.metaKey || event.button === 1
}
