export function buildMessageLongUid(accountId: number, folder: string, uid: string): string {
  return `${accountId}:${folder}:${uid}`
}

export function parseMessageLongUid(longUid: string): {
  accountId: number
  folder: string
  uid: string
} {
  let normalizedLongUid = longUid

  try {
    normalizedLongUid = decodeURIComponent(longUid)
  } catch {
    normalizedLongUid = longUid
  }

  const parts = normalizedLongUid.split(':')

  if (parts.length >= 3) {
    const accountId = Number(parts[0])
    const uid = parts[parts.length - 1] ?? ''
    const folder = parts.slice(1, -1).join(':')

    return {
      accountId: Number.isFinite(accountId) ? accountId : 0,
      folder,
      uid,
    }
  }

  return {
    accountId: 0,
    folder: '',
    uid: longUid,
  }
}

export function buildMessageRouteUid(longUid: string): string {
  return `msg${longUid}`
}

export function parseMessageRouteUid(segment: string): string {
  if (!segment.startsWith('msg')) {
    return ''
  }

  const rawUid = segment.slice(3)

  try {
    return decodeURIComponent(rawUid)
  } catch {
    return rawUid
  }
}
