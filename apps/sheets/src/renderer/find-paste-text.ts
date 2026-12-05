/** Remove TSV padding only when the clipboard identifies a single merged cell. */
export function findPasteText(text: string, html: string): string {
  if (!html || !/[\t\r\n]/.test(text)) return text
  const document = new DOMParser().parseFromString(html, 'text/html')
  const tables = document.querySelectorAll('table')
  if (tables.length !== 1 || !tables[0]) return text
  const cells = tables[0].querySelectorAll('td, th')
  if (cells.length !== 1) return text
  const cell = cells[0] as HTMLTableCellElement
  if (cell.colSpan <= 1 && cell.rowSpan <= 1) return text
  const rows = text.split(/\r\n|\r|\n/).map((row) => row.split('\t'))
  if (rows.length !== cell.rowSpan || rows.some((row) => row.length !== cell.colSpan)) return text
  const values = rows.flat().filter((value) => value !== '')
  return values.length === 1 ? values[0]! : text
}
