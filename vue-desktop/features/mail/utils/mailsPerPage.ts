const STANDARD_MAILS_PER_PAGE_LIST = [10, 20, 30, 50, 75, 100, 150, 200] as const

export function getAdaptedMailsPerPageList(value: number): number[] {
  if (!STANDARD_MAILS_PER_PAGE_LIST.includes(value as (typeof STANDARD_MAILS_PER_PAGE_LIST)[number])) {
    return [...STANDARD_MAILS_PER_PAGE_LIST, value].sort((left, right) => left - right)
  }

  return [...STANDARD_MAILS_PER_PAGE_LIST]
}
