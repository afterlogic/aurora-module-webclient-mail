let pendingReplyText = ''
let pendingReplyDraftUid = ''

export function setQuickReplyPendingData(text: string, draftUid: string): void {
  pendingReplyText = text
  pendingReplyDraftUid = draftUid
}

export function consumeQuickReplyPendingData(): { text: string; draftUid: string } {
  const data = {
    text: pendingReplyText,
    draftUid: pendingReplyDraftUid,
  }

  pendingReplyText = ''
  pendingReplyDraftUid = ''

  return data
}
