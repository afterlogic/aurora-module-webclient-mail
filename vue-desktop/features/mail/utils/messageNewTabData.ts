import type { QueryKey } from '@tanstack/vue-query'

import { queryClient } from '@/api-client'
import { useSettingsStore } from '@/commons/store'
import { isLoggedIn } from '@/commons/utils/auth'
import {
  getApplicationDataSnapshot,
  type ApplicationDataSnapshot,
} from '@/commons/utils/storages/storages'

import { getMailMessageQueryKey, type GetMailMessageParams } from '../queries/getMessage.query'
import type { GetMailMessagesParams } from '../queries/getMessages.query'

const OPEN_ID_PARAM = 'mail-open-id'
const REQUEST = 'aurora:message-newtab:request'
const RESPONSE = 'aurora:message-newtab:response'

interface CachedQuery {
  key: QueryKey
  data: unknown
  updatedAt: number
}

interface MessageNewTabData {
  bootstrap: ApplicationDataSnapshot
  queries: CachedQuery[]
}

function collectQueries(message: GetMailMessageParams, listFolder: string): CachedQuery[] {
  const queries: CachedQuery[] = []
  let fullMessage: CachedQuery | undefined

  for (const { queryKey, state } of queryClient.getQueryCache().findAll({ queryKey: ['Mail'] })) {
    if (state.status !== 'success' || state.isInvalidated || state.data == null) {
      continue
    }

    const params = queryKey[2] as Partial<GetMailMessageParams & GetMailMessagesParams> | null
    if (params?.AccountID !== message.AccountID) {
      continue
    }

    const entry = { key: queryKey, data: state.data, updatedAt: state.dataUpdatedAt }
    switch (queryKey[1]) {
      case 'GetFolders':
        queries.push(entry)
        break
      case 'GetMessages':
      case 'GetUnifiedMailboxMessages':
        if (params.Folder === listFolder && params.Offset === 0 && !params.Search && !params.Filters) {
          queries.push(entry)
        }
        break
      case 'GetMessage': {
        const data = state.data as Record<string, unknown>
        const hasBody = [data.Html, data.Plain, data.PlainRaw].some((body) => typeof body === 'string')
        if (
          params.Folder === message.Folder &&
          params.Uid === message.Uid &&
          data['@Object'] === 'Object/Message' &&
          data.Truncated === false &&
          hasBody &&
          (!fullMessage || fullMessage.updatedAt < entry.updatedAt)
        ) {
          fullMessage = { ...entry, key: getMailMessageQueryKey(message) }
        }
        break
      }
    }
  }

  if (fullMessage) {
    queries.push(fullMessage)
  }
  return queries
}

export function openMessageTabWithData(
  href: string,
  message: Omit<GetMailMessageParams, 'MessageBodyTruncationThreshold'>,
  listFolder: string,
): Window | null {
  const bootstrap = getApplicationDataSnapshot()
  if (!bootstrap || !isLoggedIn()) {
    return window.open(href, '_blank')
  }

  const url = new URL(href)
  const id = crypto.getRandomValues(new Uint32Array(4)).join('-')
  url.searchParams.set(OPEN_ID_PARAM, id)
  const popup = window.open(url, '_blank')
  if (!popup) {
    return null
  }

  const { messageBodyTruncationThreshold } = useSettingsStore().mailMessageViewerSettings
  const listener = new AbortController()
  const timeout = window.setTimeout(() => listener.abort(), 60_000)

  window.addEventListener('message', (event: MessageEvent) => {
    const request = event.data
    if (
      event.origin !== url.origin || event.source !== popup ||
      request?.type !== REQUEST || request.id !== id || request.hash !== url.hash
    ) {
      return
    }

    listener.abort()
    window.clearTimeout(timeout)
    if (getApplicationDataSnapshot()?.appData.AuthenticatedUserId !== bootstrap.appData.AuthenticatedUserId) {
      return
    }

    const queries = collectQueries({
      ...message,
      MessageBodyTruncationThreshold: messageBodyTruncationThreshold,
    }, listFolder)
    try {
      // The API responses are JSON. Copy them to unwrap any Vue proxies before postMessage.
      const payload = JSON.parse(JSON.stringify({ bootstrap, queries })) as MessageNewTabData
      popup.postMessage({ type: RESPONSE, id, payload }, url.origin)
    } catch {
      // The new tab falls back to server bootstrap if the snapshot cannot be sent.
    }
  }, { signal: listener.signal })

  return popup
}

export function requestMessageNewTabData(): Promise<MessageNewTabData | null> {
  const url = new URL(window.location.href)
  const id = url.searchParams.get(OPEN_ID_PARAM)
  if (!id) {
    return Promise.resolve(null)
  }

  // The launch ID is single-use. Reloads and copied links use server bootstrap.
  url.searchParams.delete(OPEN_ID_PARAM)
  window.history.replaceState(window.history.state, '', url)
  const opener = window.opener as Window | null
  if (!opener || opener.closed) {
    return Promise.resolve(null)
  }

  return new Promise((resolve) => {
    const listener = new AbortController()
    const timeout = window.setTimeout(() => finish(null), 350)

    function finish(payload: MessageNewTabData | null): void {
      listener.abort()
      window.clearTimeout(timeout)
      resolve(payload)
    }

    window.addEventListener('message', (event: MessageEvent) => {
      const response = event.data
      if (
        event.origin === url.origin && event.source === opener &&
        response?.type === RESPONSE && response.id === id &&
        response.payload?.bootstrap?.appData && response.payload.bootstrap.translations &&
        Array.isArray(response.payload.queries)
      ) {
        finish(response.payload as MessageNewTabData)
      }
    }, { signal: listener.signal })

    try {
      opener.postMessage({ type: REQUEST, id, hash: url.hash }, url.origin)
    } catch {
      finish(null)
    }
  })
}
