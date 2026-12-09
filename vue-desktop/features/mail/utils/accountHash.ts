/**
 * Port of legacy Utils.getHash from CoreWebclient/js/utils/Common.js
 */
export function getAccountHash(accountId: number, email: string): string {
  const uniqueValue = String(accountId) + email
  let hash = 0
  let index = 0
  const length = uniqueValue.length

  while (index < length) {
    hash = ((hash << 5) - hash + uniqueValue.charCodeAt(index++)) << 0
  }

  return String(hash)
}
