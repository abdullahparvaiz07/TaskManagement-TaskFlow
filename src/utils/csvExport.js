/**
 * Safe CSV serialization & download helper.
 * Escapes RFC-4180 quotes/commas/newlines and neutralizes spreadsheet formula injection.
 */

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/

export function escapeCsvCell(value) {
  if (value === null || value === undefined) return ''
  let str = String(value)
  if (FORMULA_PREFIX_RE.test(str)) {
    str = `'${str}`
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function buildCsvContent(headers, rows) {
  const headerLine = headers.map(escapeCsvCell).join(',')
  const bodyLines = rows.map((row) => row.map(escapeCsvCell).join(','))
  return [headerLine, ...bodyLines].join('\r\n')
}

export function downloadCsvFile(filename, headers, rows) {
  const csv = buildCsvContent(headers, rows)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', filename)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
