/**
 * Pecahan dashboard mengikut jenis (tab di atas dashboard).
 * Susunan: JV dulu (syarikat, tanah), kemudian Tanah MD, akhir sekali Personal Loan.
 * - all: semua portfolio
 * - jv_syarikat / jv_tanah / pinjaman_individu: tapis senarai fasiliti
 * - tanah: tab Tanah MD — papar ringkasan lot tanah (bukan financing)
 */
export const DASHBOARD_TYPES = [
  { key: 'all', label: 'All' },
  { key: 'jv_syarikat', label: 'Company JV' },
  { key: 'jv_tanah', label: 'Land JV' },
  { key: 'tanah', label: 'Tanah MD' },
  { key: 'pinjaman_individu', label: 'Personal Loan' },
] as const

export type DashboardType = (typeof DASHBOARD_TYPES)[number]['key']

export function parseDashboardType(raw: unknown): DashboardType {
  if (typeof raw === 'string') {
    const found = DASHBOARD_TYPES.find((t) => t.key === raw)
    if (found) return found.key
  }
  return 'all'
}

/** Kategori fasiliti untuk tab financing (null = semua, tanah diurus berasingan). */
export function dashboardTypeToKategori(type: DashboardType): string | null {
  if (type === 'jv_syarikat' || type === 'jv_tanah' || type === 'pinjaman_individu') return type
  return null
}
