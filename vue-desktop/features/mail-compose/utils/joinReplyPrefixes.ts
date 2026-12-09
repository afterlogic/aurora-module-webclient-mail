/**
 * Port of legacy MessageUtils.joinReplyPrefixesInSubject from
 * modules/MailWebclient/js/utils/Message.js
 */
export function joinReplyPrefixesInSubject(
  subject: string,
  rePrefix: string,
  fwdPrefix: string,
): string {
  const rePrefixes = [rePrefix.toUpperCase()]
  const fwdPrefixes = [fwdPrefix.toUpperCase()]
  const prefixPattern = [...new Set([...rePrefixes, ...fwdPrefixes])].join('|')
  const parts = subject.split(':')
  const resultParts: Array<{ prefix: string; count: number }> = []
  let subjectEnd = ''

  for (const part of parts) {
    if (subjectEnd.length === 0) {
      const partUpper = part.trim().toUpperCase()
      let isRe = rePrefixes.includes(partUpper)
      let isFwd = fwdPrefixes.includes(partUpper)
      let count = 1
      const lastResultPart = resultParts.length > 0 ? resultParts[resultParts.length - 1] : null

      if (!isRe && !isFwd) {
        const match = new RegExp(`^\\s?(${prefixPattern})\\s?[\\[\\(]([\\d]+)[\\]\\)]$`, 'gi').exec(
          partUpper,
        )

        if (match && match.length === 3) {
          isRe = rePrefixes.includes(match[1]?.toUpperCase() ?? '')
          isFwd = fwdPrefixes.includes(match[1]?.toUpperCase() ?? '')
          count = Number.parseInt(match[2] ?? '1', 10) || 1
        }
      }

      if (isRe) {
        if (lastResultPart && lastResultPart.prefix === rePrefix) {
          lastResultPart.count += count
        } else {
          resultParts.push({ prefix: rePrefix, count })
        }
      } else if (isFwd) {
        if (lastResultPart && lastResultPart.prefix === fwdPrefix) {
          lastResultPart.count += count
        } else {
          resultParts.push({ prefix: fwdPrefix, count })
        }
      } else {
        subjectEnd = part
      }
    } else {
      subjectEnd += `:${part}`
    }
  }

  let replySubject = ''

  for (const resultPart of resultParts) {
    if (resultPart.count === 1) {
      replySubject += `${resultPart.prefix}: `
    } else {
      replySubject += `${resultPart.prefix}[${resultPart.count}]: `
    }
  }

  return replySubject + subjectEnd.trim()
}
