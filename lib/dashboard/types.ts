import type { MonthlyTrendPoint } from '@/components/dashboard/DashboardCharts'

export interface StatusCounts {
  aktif: number
  tertunggak: number
  tindakan_guaman: number
  selesai: number
}

export type StatusCountsByKategori = Record<string, StatusCounts>

export type FinancingKategori = 'jv_syarikat' | 'jv_tanah' | 'pinjaman_individu'

export interface DashboardOverdueRow {
  id: string
  kod_rujukan: string
  nama_peminjam: string
  pembiaya_modal: string
  jumlah_pembiayaan: number
  kategori: string
  jumlah_tunggakan_semasa: number
  jumlah_waive_md?: number | null
  status_fasiliti: string
}

export interface FinancierExposure {
  nama: string
  count: number
  pembiayaan: number
  tunggakan: number
}

export interface DashboardMetrics {
  totalPembiayaan: number
  totalTunggakan: number
  totalCagaran: number
  facilityCount: number
  statusCounts: StatusCounts
  statusCountsByKategori: StatusCountsByKategori
  categoryCounts: Record<
    FinancingKategori,
    { count: number; pembiayaan: number; tunggakan: number }
  >
  overdueList: DashboardOverdueRow[]
  monthlyTrend: MonthlyTrendPoint[]
  topFinanciers: FinancierExposure[]
}
