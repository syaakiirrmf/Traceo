import { describe, expect, it } from 'vitest'
import { ilikeOrFilter, sanitizeSearch } from './search'

describe('sanitizeSearch', () => {
  it('keeps commas, parentheses and dots (safe inside quotes)', () => {
    expect(sanitizeSearch('  Syarikat ABC Sdn. Bhd, (M)  ')).toBe('Syarikat ABC Sdn. Bhd, (M)')
  })

  it('strips quotes, backslashes and LIKE wildcards', () => {
    expect(sanitizeSearch('a"b\\c%d_e*f')).toBe('a b c d e f')
  })

  it('strips control characters and collapses whitespace', () => {
    expect(sanitizeSearch('a\n\tb\u0000c')).toBe('a b c')
  })

  it('caps length', () => {
    expect(sanitizeSearch('x'.repeat(500))).toHaveLength(100)
  })

  it('handles null/undefined', () => {
    expect(sanitizeSearch(null)).toBe('')
    expect(sanitizeSearch(undefined)).toBe('')
  })
})

describe('ilikeOrFilter', () => {
  it('returns undefined for empty input', () => {
    expect(ilikeOrFilter(['a'], '   ')).toBeUndefined()
    expect(ilikeOrFilter(['a'], '%%__')).toBeUndefined()
    expect(ilikeOrFilter([], 'abc')).toBeUndefined()
  })

  it('quotes the value for every column', () => {
    expect(ilikeOrFilter(['nama_peminjam', 'kod_rujukan'], 'JV-0')).toBe(
      'nama_peminjam.ilike."%JV-0%",kod_rujukan.ilike."%JV-0%"'
    )
  })

  it('cannot inject an extra filter condition', () => {
    const f = ilikeOrFilter(['nama_peminjam'], 'x",id.neq.0,nama_peminjam.ilike."y')
    // The quote is stripped, so the whole input stays one quoted value.
    expect(f).toBe('nama_peminjam.ilike."%x ,id.neq.0,nama peminjam.ilike. y%"')
    expect(f?.match(/"/g)).toHaveLength(2)
  })
})
