import { describe, it, expect } from 'vitest'
import { jumlahDividen, jumlahPenerima } from './dividen'
import { penerimaDividenSchema } from './validation'
import { buildPerubahan } from './audit-describe'

const ali = { nama: 'Ali', bulanan: 2000, bulan: 12, jumlah_override: null }
const abu = { nama: 'Abu', bulanan: 1000, bulan: 6, jumlah_override: null }

describe('recipient dividends', () => {
  it('sums different periods without multiplying the combined amount by one period', () => {
    expect(jumlahDividen([ali, abu])).toEqual({
      dividen_bulanan: 3000,
      tempoh_dividen_bulan: null,
      jumlah_dividen_tempoh: 30000,
    })
  })
  it('retains a common period and uses cents for addition', () => {
    expect(
      jumlahDividen([
        { ...ali, bulanan: 0.1 },
        { ...abu, bulanan: 0.2, bulan: 12 },
      ])
    ).toEqual({ dividen_bulanan: 0.3, tempoh_dividen_bulan: 12, jumlah_dividen_tempoh: 3.6 })
  })
  it('preserves manual totals including zero', () => {
    expect(jumlahPenerima({ ...ali, jumlah_override: 0 })).toBe(0)
    expect(jumlahDividen([{ ...ali, jumlah_override: 22000 }, abu]).jumlah_dividen_tempoh).toBe(
      28000
    )
  })
  it('clears totals when the last recipient is removed', () => {
    expect(jumlahDividen([])).toEqual({
      dividen_bulanan: 0,
      tempoh_dividen_bulan: null,
      jumlah_dividen_tempoh: 0,
    })
  })
  it('accepts legacy omissions and parses recipient JSON', () => {
    expect(penerimaDividenSchema.parse(undefined)).toEqual([])
    expect(penerimaDividenSchema.parse(JSON.stringify([ali, abu]))).toEqual([ali, abu])
  })
  it.each([
    '{bad json',
    '{}',
    [{ ...ali, nama: ' ' }],
    [{ ...ali, bulanan: -1 }],
    [{ ...ali, bulanan: 1.001 }],
    [{ ...ali, bulan: 0 }],
    [{ ...ali, bulan: 121 }],
    [{ ...ali, bulan: 1.5 }],
    [{ ...ali, jumlah_override: -1 }],
    Array(101).fill(ali),
  ])('rejects invalid recipients: %j', (value) => {
    expect(penerimaDividenSchema.safeParse(value).success).toBe(false)
  })
  it('audits recipient changes even when combined totals are unchanged', () => {
    expect(
      buildPerubahan({ penerima_dividen: [ali] }, { penerima_dividen: [{ ...ali, nama: 'Abu' }] }, [
        'penerima_dividen',
      ])
    ).toHaveProperty('penerima_dividen')
    expect(
      buildPerubahan({ penerima_dividen: [ali] }, { penerima_dividen: [{ ...ali }] }, [
        'penerima_dividen',
      ])
    ).toEqual({})
  })
})
