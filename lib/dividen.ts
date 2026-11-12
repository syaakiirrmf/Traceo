import type { DividenPenerima } from '@/types'

export function jumlahPenerima(p: DividenPenerima): number {
  return p.jumlah_override ?? (Math.round(p.bulanan * 100) * p.bulan) / 100
}

export function jumlahDividen(rows: DividenPenerima[]) {
  return {
    dividen_bulanan: rows.reduce((sum, p) => sum + Math.round(p.bulanan * 100), 0) / 100,
    tempoh_dividen_bulan:
      rows.length && rows.every((p) => p.bulan === rows[0].bulan) ? rows[0].bulan : null,
    jumlah_dividen_tempoh:
      rows.reduce((sum, p) => sum + Math.round(jumlahPenerima(p) * 100), 0) / 100,
  }
}

export function penerimaText(p: DividenPenerima): string {
  const rm = (n: number) =>
    new Intl.NumberFormat('en-MY', { style: 'currency', currency: 'MYR' }).format(n)
  return `${p.nama}: ${rm(p.bulanan)}/month × ${p.bulan} months = ${rm(jumlahPenerima(p))}${p.jumlah_override != null ? ' (manual total)' : ''}`
}
