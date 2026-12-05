// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { findPasteText } from '../src/renderer/find-paste-text'

describe('findPasteText', () => {
  it('removes empty TSV columns belonging to one merged cell', () => {
    expect(
      findPasteText(
        '2026년 10월 21일\t\t',
        '<table><tr><td colspan="3">2026년 10월 21일</td></tr></table>',
      ),
    ).toBe('2026년 10월 21일')
  })

  it('removes leading and trailing padding in a merged region', () => {
    expect(findPasteText('\tvalue\t', '<table><tr><td colspan="3">value</td></tr></table>')).toBe(
      'value',
    )
    expect(
      findPasteText(
        'value\t\n\t',
        '<table><tr><td colspan="2" rowspan="2">value</td></tr><tr></tr></table>',
      ),
    ).toBe('value')
  })

  it('preserves tabs in ordinary text and multi-cell selections', () => {
    expect(findPasteText('abc\t\t', '')).toBe('abc\t\t')
    expect(findPasteText('abc\t\t', '<table><tr><td>abc</td><td></td><td></td></tr></table>')).toBe(
      'abc\t\t',
    )
    expect(findPasteText('abc\tother', '<table><tr><td colspan="2">abc</td></tr></table>')).toBe(
      'abc\tother',
    )
  })
})
