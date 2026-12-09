export function parseMailFilterTemplate(template: string): string[] {
  const parts = ['']

  for (const item of template.split(/,{0,1}\s/)) {
    const lastIndex = parts.length - 1
    const lastPart = parts[lastIndex] ?? ''

    if (item.startsWith('%') || lastPart.endsWith('%')) {
      parts.push(item)
    } else {
      parts[lastIndex] = `${lastPart} ${item}`.trim()
    }
  }

  return parts.filter((part) => part !== '')
}

export function getFilterDependedText(part: string): string {
  return part.replace(/%/g, '').split('=')[1] || ''
}

export function getFilterDependedFieldName(part: string): string {
  return part.replace(/[=](.*)/g, '').split('-')[1]?.toLowerCase() || ''
}
