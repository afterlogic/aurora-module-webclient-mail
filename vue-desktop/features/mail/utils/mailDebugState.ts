/**
 * Lightweight mail debug flags for `CoreWebclient::GetDebugInfo`
 * (legacy MailCache.checkMailStarted / messagesLoading).
 */

let checkMailStarted = false
let messagesLoading = false

export function setMailCheckMailStarted(value: boolean): void {
  checkMailStarted = value
}

export function setMailMessagesLoading(value: boolean): void {
  messagesLoading = value
}

export function getMailDebugInfoLine(): string {
  return `checkMailStarted: ${checkMailStarted}, messagesLoading: ${messagesLoading}`
}
