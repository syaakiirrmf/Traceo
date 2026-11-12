import { jumlahDividen } from '@/lib/dividen'
import type { DividenPenerima } from '@/types'

type FacilityAmounts = {
  kategori?: string | null
  jumlah_pembiayaan?: number | string | null
  perkongsian_keuntungan?: number | string | null
  jumlah_dividen_tempoh?: number | string | null
  penerima_dividen?: DividenPenerima[] | null
  status_fasiliti?: string | null
}

export function facilityProfit(f: FacilityAmounts): number {
  if (f.kategori === 'jv_tanah') return Number(f.perkongsian_keuntungan) || 0
  return f.penerima_dividen?.length
    ? jumlahDividen(f.penerima_dividen).jumlah_dividen_tempoh
    : Number(f.jumlah_dividen_tempoh) || 0
}

export function facilityGrossArrears(f: FacilityAmounts): number {
  return (Number(f.jumlah_pembiayaan) || 0) + facilityProfit(f)
}

export function facilityBalance(f: FacilityAmounts, paid: number): number {
  if (f.status_fasiliti === 'selesai') return 0
  return (
    Math.max(
      0,
      Math.round(facilityGrossArrears(f) * 100) - Math.round(paid * 100)
    ) / 100
  )
}

// Migration 034 maintains this net balance atomically; never deduct payments or waiver again.
export function effectiveArrears(f: {
  status_fasiliti?: string | null
  jumlah_tunggakan_semasa?: number | string | null
  jumlah_waive_md?: number | string | null
}): number {
  return f.status_fasiliti === 'selesai' ? 0 : Math.max(0, Number(f.jumlah_tunggakan_semasa) || 0)
}
