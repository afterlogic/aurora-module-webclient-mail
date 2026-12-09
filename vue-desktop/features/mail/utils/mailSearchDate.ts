import {
  formatClientDate,
  parseClientDate,
} from '@/commons/utils/dateFormat'

const DATE_FORMAT_FOR_BACKEND = 'YYYY.MM.DD'

function padDatePart(value: number): string {
  return String(value).padStart(2, '0')
}

function formatBackendDate(date: Date): string {
  return [
    date.getFullYear(),
    padDatePart(date.getMonth() + 1),
    padDatePart(date.getDate()),
  ].join('.')
}

export function formatSearchDateForDisplay(
  inputString: string,
  dateFormat: string,
): string {
  const dateRegex = /date:([^/]*)(\/([^/]*))?/
  const match = inputString.match(dateRegex)

  if (!match) {
    return inputString
  }

  const dateStartBackend = match[1] ?? ''
  const dateEndBackend = match[3] ?? ''
  const dateStart = parseBackendDateForDisplay(dateStartBackend, dateFormat)
  const dateEnd = parseBackendDateForDisplay(dateEndBackend, dateFormat)

  if (!dateStart && !dateEnd) {
    return inputString
  }

  const regex = /(\w+):(\S+)/g
  const matches = inputString.match(regex)
  const parts: string[] = []

  if (matches) {
    for (const entry of matches) {
      const [keyword, ...rest] = entry.split(':')
      const value = keyword === 'date' ? `${dateStart} - ${dateEnd}` : rest.join(':')
      parts.push(`${keyword}:${value}`)
    }
  }

  return parts.join(' ')
}

function parseBackendDateForDisplay(value: string, dateFormat: string): string {
  if (!value) {
    return ''
  }

  const parts = value.split('.').map(Number)

  if (parts.length !== 3 || parts.some((part) => Number.isNaN(part))) {
    return value
  }

  const [year, month, day] = parts as [number, number, number]
  const date = new Date(year, month - 1, day)

  return formatClientDate(date, dateFormat)
}

export function changeDateStartAndDateEndFormatForSend(
  dateStartClientFormat: string,
  dateEndClientFormat: string,
  dateFormat: string,
): [string, string] {
  const dateStart = parseClientDate(dateStartClientFormat, dateFormat)
  const dateEnd = parseClientDate(dateEndClientFormat, dateFormat)

  return [
    dateStart ? formatBackendDate(dateStart) : '',
    dateEnd ? formatBackendDate(dateEnd) : '',
  ]
}

export function parseSearchFoldersMode(search: string): string {
  if (/(^|\s)folders:all(\s|$)/.test(search)) {
    return 'all'
  }

  if (/(^|\s)folders:sub(\s|$)/.test(search)) {
    return 'sub'
  }

  return ''
}

export function manualChangeSearchString(searchInput: string, dateFormat: string): string {
  const searchKeywords = ['date:', 'subject:', 'text:', 'from:', 'to:', 'has:', 'folders:']
  const regex = new RegExp(`\\s(${searchKeywords.join('|')})`, 'g')
  const searchInputArr = (` ${searchInput}`).split(regex)
  let newSearchInput = ''

  if (searchInputArr.length > 1) {
    for (let index = 1; index < searchInputArr.length; index += 2) {
      const keyword = searchInputArr[index]
      const value = searchInputArr[index + 1] ?? ''

      if (keyword === 'date:') {
        const [dateStartClientFormat = '', dateEndClientFormat = ''] = value.split(' - ')
        const [dateStartServerFormat, dateEndServerFormat] = changeDateStartAndDateEndFormatForSend(
          dateStartClientFormat,
          dateEndClientFormat,
          dateFormat,
        )

        if (dateStartServerFormat || dateEndServerFormat) {
          newSearchInput += `${keyword}${dateStartServerFormat}/${dateEndServerFormat} `
        }
      } else {
        newSearchInput += `${keyword}${value} `
      }
    }
  } else {
    newSearchInput = searchInput
  }

  return newSearchInput.trim()
}

export function escapeSearchToken(text: string): string {
  let value = text.trim().replace(/"/g, '\\"')

  if (value.includes(' ') || value.includes('"')) {
    value = `"${value}"`
  }

  return value
}

export function buildAdvancedSearchString(options: {
  from: string
  to: string
  subject: string
  text: string
  hasAttachments: boolean
  dateStart: string
  dateEnd: string
  foldersMode: string
  dateFormat: string
}): string {
  const output: string[] = []

  if (options.from) {
    output.push(`from:${escapeSearchToken(options.from)}`)
  }

  if (options.to) {
    output.push(`to:${escapeSearchToken(options.to)}`)
  }

  if (options.subject) {
    output.push(`subject:${escapeSearchToken(options.subject)}`)
  }

  if (options.text) {
    output.push(`text:${escapeSearchToken(options.text)}`)
  }

  if (options.hasAttachments) {
    output.push('has:attachments')
  }

  const [dateStartServerFormat, dateEndServerFormat] = changeDateStartAndDateEndFormatForSend(
    options.dateStart,
    options.dateEnd,
    options.dateFormat,
  )

  if (dateStartServerFormat || dateEndServerFormat) {
    output.push(`date:${escapeSearchToken(dateStartServerFormat)}/${escapeSearchToken(dateEndServerFormat)}`)
  }

  if (options.foldersMode === 'sub' || options.foldersMode === 'all') {
    output.push(`folders:${options.foldersMode}`)
  }

  return output.join(' ')
}

export { DATE_FORMAT_FOR_BACKEND }
