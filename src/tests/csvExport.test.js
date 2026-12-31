import { describe, expect, it } from 'vitest'
import { buildCsvContent, escapeCsvCell } from '../utils/csvExport'

describe('csvExport', () => {
  it('neutralizes spreadsheet formula injection prefixes', () => {
    expect(escapeCsvCell('=CMD()')).toBe("'=CMD()")
    expect(escapeCsvCell('+1+1')).toBe("'+1+1")
    expect(escapeCsvCell('-2+3')).toBe("'-2+3")
    expect(escapeCsvCell('@SUM(A1)')).toBe("'@SUM(A1)")
  })

  it('quotes cells containing commas, quotes, or newlines per RFC-4180', () => {
    expect(escapeCsvCell('Task, "Urgent"')).toBe('"Task, ""Urgent"""')
    const csv = buildCsvContent(['Title', 'Formula'], [['Hello, World', '=1+1']])
    expect(csv).toBe('Title,Formula\r\n"Hello, World",\'=1+1')
  })
})
