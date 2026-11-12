import { describe, expect, it } from 'vitest'
import { effectiveArrears, facilityBalance, facilityGrossArrears, facilityProfit } from './arrears'

const base = { kategori: 'jv_syarikat', jumlah_pembiayaan: 1000, jumlah_dividen_tempoh: 200 }

describe('Arrears = A + Profit Sharing', () => {
  it('adds capital and period profit for company JV and individual loans', () => {
    expect(facilityGrossArrears(base)).toBe(1200)
    expect(facilityGrossArrears({ ...base, kategori: 'pinjaman_individu' })).toBe(1200)
  })
  it('uses land profit sharing as B', () => {
    expect(
      facilityGrossArrears({ ...base, kategori: 'jv_tanah', perkongsian_keuntungan: 400 })
    ).toBe(1400)
  })
  it('keeps arrears gross while balance deducts payments', () => {
    expect(facilityGrossArrears(base)).toBe(1200)
    expect(facilityBalance(base, 200)).toBe(1000)
  })
})

describe('A + B - Paid Payment', () => {
  it.each(['jv_syarikat', 'pinjaman_individu'])('uses total period profit for %s', (kategori) => {
    expect(facilityBalance({ ...base, kategori }, 100)).toBe(1100)
  })
  it('uses the land profit-sharing amount for land JV', () => {
    expect(
      facilityBalance({ ...base, kategori: 'jv_tanah', perkongsian_keuntungan: 400 }, 100)
    ).toBe(1300)
  })
  it('adds recipients with different periods and preserves manual totals', () => {
    const f = {
      ...base,
      penerima_dividen: [
        { nama: 'Ali', bulanan: 2000, bulan: 12, jumlah_override: null },
        { nama: 'Abu', bulanan: 1000, bulan: 6, jumlah_override: 5000 },
      ],
    }
    expect(facilityProfit(f)).toBe(29000)
    expect(facilityBalance(f, 500)).toBe(29500)
  })
  it('uses original A and B for successive payments and deletions', () => {
    expect(facilityBalance(base, 100)).toBe(1100)
    expect(facilityBalance(base, 300)).toBe(900)
    expect(facilityBalance(base, 200)).toBe(1000)
    expect(facilityBalance(base, 0)).toBe(1200)
  })
  it('does not deduct waiver or payments a second time from the stored net balance', () => {
    expect(
      effectiveArrears({
        status_fasiliti: 'aktif',
        jumlah_tunggakan_semasa: 900,
        jumlah_waive_md: 400,
      })
    ).toBe(900)
  })
  it('clears completed facilities and floors overpayment at zero', () => {
    expect(facilityBalance({ ...base, status_fasiliti: 'selesai' }, 0)).toBe(0)
    expect(facilityBalance(base, 1300)).toBe(0)
    expect(effectiveArrears({ status_fasiliti: 'selesai', jumlah_tunggakan_semasa: 1200 })).toBe(0)
  })
  it('calculates in cents', () => {
    expect(
      facilityBalance({ ...base, jumlah_pembiayaan: 0.1, jumlah_dividen_tempoh: 0.2 }, 0.1)
    ).toBe(0.2)
  })
  it('treats missing structured profit as zero without guessing from notes', () => {
    expect(facilityBalance({ jumlah_pembiayaan: '1000' }, 100)).toBe(900)
    expect(effectiveArrears({})).toBe(0)
  })
})
