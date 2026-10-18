import { describe, expect, it } from 'vitest'
import { effectiveArrears } from './arrears'

describe('effectiveArrears', () => {
  it('returns 0 for selesai even with leftover arrears', () => {
    expect(effectiveArrears({ status_fasiliti: 'selesai', jumlah_tunggakan_semasa: 3000 })).toBe(0)
  })

  it('returns the amount for non-completed statuses', () => {
    expect(
      effectiveArrears({ status_fasiliti: 'tertunggak', jumlah_tunggakan_semasa: 3000 })
    ).toBe(3000)
    expect(effectiveArrears({ status_fasiliti: 'aktif', jumlah_tunggakan_semasa: 1500 })).toBe(
      1500
    )
    expect(
      effectiveArrears({ status_fasiliti: 'tindakan_guaman', jumlah_tunggakan_semasa: 500 })
    ).toBe(500)
  })

  it('coerces string/null to number', () => {
    expect(effectiveArrears({ status_fasiliti: 'aktif', jumlah_tunggakan_semasa: '200' })).toBe(
      200
    )
    expect(effectiveArrears({ status_fasiliti: 'aktif', jumlah_tunggakan_semasa: null })).toBe(0)
    expect(effectiveArrears({})).toBe(0)
  })

  it('auto-deducts completed from a total (10000 - 3000 = 7000)', () => {
    const list = [
      { status_fasiliti: 'tertunggak', jumlah_tunggakan_semasa: 7000 },
      { status_fasiliti: 'selesai', jumlah_tunggakan_semasa: 3000 },
    ]
    expect(list.reduce((s, f) => s + effectiveArrears(f), 0)).toBe(7000)
  })

  describe('jumlah_waive_md', () => {
    it('full waiver → 0 (arrears 4000, waived 4000)', () => {
      expect(
        effectiveArrears({
          status_fasiliti: 'tertunggak',
          jumlah_tunggakan_semasa: 4000,
          jumlah_waive_md: 4000,
        })
      ).toBe(0)
    })

    it('partial waiver reduces arrears (5000 - 2000 = 3000)', () => {
      expect(
        effectiveArrears({
          status_fasiliti: 'tertunggak',
          jumlah_tunggakan_semasa: 5000,
          jumlah_waive_md: 2000,
        })
      ).toBe(3000)
    })

    it('over-waiver is clamped to 0 (1000 - 9999 → 0)', () => {
      expect(
        effectiveArrears({
          status_fasiliti: 'tertunggak',
          jumlah_tunggakan_semasa: 1000,
          jumlah_waive_md: 9999,
        })
      ).toBe(0)
    })

    it('selesai still returns 0 regardless of waiver', () => {
      expect(
        effectiveArrears({
          status_fasiliti: 'selesai',
          jumlah_tunggakan_semasa: 4000,
          jumlah_waive_md: 4000,
        })
      ).toBe(0)
    })

    it('no waiver field (undefined) has no effect', () => {
      expect(
        effectiveArrears({ status_fasiliti: 'tertunggak', jumlah_tunggakan_semasa: 4000 })
      ).toBe(4000)
    })
  })
})
