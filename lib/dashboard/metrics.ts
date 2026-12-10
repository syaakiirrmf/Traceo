import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'
import type { MonthlyTrendPoint } from '@/components/dashboard/DashboardCharts'
import { effectiveArrears } from '@/lib/arrears'
import { cacheGet, cacheSetInBackground, cacheDelByPrefix } from '@/lib/cache'
import type { UserRole } from '@/types'
import type {
  DashboardMetrics,
  DashboardOverdueRow,
  FinancingKategori,
  StatusCounts,
  StatusCountsByKategori,
} from './types'

const FINANCING_KATEGORI: FinancingKategori[] = [
  'jv_syarikat',
  'jv_tanah',
  'pinjaman_individu',
]

const EMPTY_STATUS: StatusCounts = {
  aktif: 0,
  tertunggak: 0,
  tindakan_guaman: 0,
  selesai: 0,
}

const EMPTY_CATEGORY_COUNTS: DashboardMetrics['categoryCounts'] = {
  jv_syarikat: { count: 0, pembiayaan: 0, tunggakan: 0 },
  jv_tanah: { count: 0, pembiayaan: 0, tunggakan: 0 },
  pinjaman_individu: { count: 0, pembiayaan: 0, tunggakan: 0 },
}

interface FasilitiMetricRow {
  id: string
  kod_rujukan: string
  kategori: string
  nama_peminjam: string
  pembiaya_modal: string
  jumlah_pembiayaan: number | string
  jumlah_tunggakan_semasa: number | string
  jumlah_waive_md: number | string | null
  status_fasiliti: string
  dicipta_pada: string
}

function toStatusCounts(raw: unknown): StatusCounts {
  const value = (raw ?? {}) as Record<string, unknown>
  return {
    aktif: Number(value.aktif) || 0,
    tertunggak: Number(value.tertunggak) || 0,
    tindakan_guaman: Number(value.tindakan_guaman) || 0,
    selesai: Number(value.selesai) || 0,
  }
}

function emptyStatusCountsByKategori(): StatusCountsByKategori {
  return {
    all: { ...EMPTY_STATUS },
    jv_syarikat: { ...EMPTY_STATUS },
    jv_tanah: { ...EMPTY_STATUS },
    pinjaman_individu: { ...EMPTY_STATUS },
  }
}

function buildMonthlyTrend(rows: FasilitiMetricRow[]): MonthlyTrendPoint[] {
  const now = new Date()
  const buckets: MonthlyTrendPoint[] = []
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    buckets.push({
      label: d.toLocaleString('ms-MY', { month: 'short', year: '2-digit' }),
      count: 0,
      pembiayaan: 0,
      tunggakan: 0,
    })
  }

  for (const f of rows) {
    if (!f.dicipta_pada) continue
    const created = new Date(f.dicipta_pada)
    if (Number.isNaN(created.getTime())) continue
    const idx =
      (created.getFullYear() - now.getFullYear()) * 12 +
      (created.getMonth() - now.getMonth()) +
      11
    if (idx >= 0 && idx < 12) {
      buckets[idx].count += 1
      buckets[idx].pembiayaan += Number(f.jumlah_pembiayaan) || 0
      buckets[idx].tunggakan += effectiveArrears(f)
    }
  }
  return buckets
}

/**
 * Fallback (RPC belum di-apply): kira agregat daripada senarai baris.
 * Ini laluan lama — hanya digunakan jika fungsi dashboard_metrics tiada.
 */
async function computeFromRows(
  supabase: SupabaseClient,
  kategori: string | null
): Promise<DashboardMetrics> {
  let fasilitiQuery = supabase
    .from('fasiliti')
    .select(
      'id, kod_rujukan, kategori, nama_peminjam, pembiaya_modal, jumlah_pembiayaan, jumlah_tunggakan_semasa, jumlah_waive_md, status_fasiliti, dicipta_pada'
    )
  if (kategori) fasilitiQuery = fasilitiQuery.eq('kategori', kategori)

  const [{ data: fasilitiData }, { data: tanahData }] = await Promise.all([
    fasilitiQuery,
    supabase.from('tanah_jv').select('anggaran_nilaian'),
  ])

  const rows = (fasilitiData ?? []) as FasilitiMetricRow[]

  const statusCounts: StatusCounts = { ...EMPTY_STATUS }
  const statusCountsByKategori = emptyStatusCountsByKategori()
  const categoryCounts: DashboardMetrics['categoryCounts'] = {
    jv_syarikat: { ...EMPTY_CATEGORY_COUNTS.jv_syarikat },
    jv_tanah: { ...EMPTY_CATEGORY_COUNTS.jv_tanah },
    pinjaman_individu: { ...EMPTY_CATEGORY_COUNTS.pinjaman_individu },
  }

  let totalPembiayaan = 0
  let totalTunggakan = 0

  for (const f of rows) {
    const pembiayaan = Number(f.jumlah_pembiayaan) || 0
    const tunggakan = effectiveArrears(f)

    totalPembiayaan += pembiayaan
    totalTunggakan += tunggakan

    if (f.status_fasiliti in statusCounts) {
      statusCounts[f.status_fasiliti as keyof StatusCounts] += 1
    }

    if (FINANCING_KATEGORI.includes(f.kategori as FinancingKategori)) {
      const key = f.kategori as FinancingKategori
      categoryCounts[key].count += 1
      categoryCounts[key].pembiayaan += pembiayaan
      categoryCounts[key].tunggakan += tunggakan
    }
  }

  for (const key of FINANCING_KATEGORI) {
    const catRows = rows.filter((f) => f.kategori === key)
    statusCountsByKategori[key] = { ...EMPTY_STATUS }
    for (const f of catRows) {
      if (f.status_fasiliti in statusCountsByKategori[key]) {
        statusCountsByKategori[key][f.status_fasiliti as keyof StatusCounts] += 1
      }
    }
  }
  statusCountsByKategori.all = { ...statusCounts }

  const overdueList: DashboardOverdueRow[] = rows
    .filter(
      (f) =>
        f.status_fasiliti === 'tertunggak' || f.status_fasiliti === 'tindakan_guaman'
    )
    .sort((a, b) => effectiveArrears(b) - effectiveArrears(a))
    .slice(0, 5)
    .map((f) => ({
      id: f.id,
      kod_rujukan: f.kod_rujukan,
      nama_peminjam: f.nama_peminjam,
      pembiaya_modal: f.pembiaya_modal,
      jumlah_pembiayaan: Number(f.jumlah_pembiayaan) || 0,
      kategori: f.kategori,
      jumlah_tunggakan_semasa: Number(f.jumlah_tunggakan_semasa) || 0,
      jumlah_waive_md: f.jumlah_waive_md == null ? null : Number(f.jumlah_waive_md),
      status_fasiliti: f.status_fasiliti,
    }))

  const financierMap = new Map<string, DashboardMetrics['topFinanciers'][number]>()
  for (const f of rows) {
    const nama = f.pembiaya_modal?.trim() || 'Not Specified'
    const cur = financierMap.get(nama) ?? {
      nama,
      count: 0,
      pembiayaan: 0,
      tunggakan: 0,
    }
    cur.count += 1
    cur.pembiayaan += Number(f.jumlah_pembiayaan) || 0
    cur.tunggakan += effectiveArrears(f)
    financierMap.set(nama, cur)
  }

  const topFinanciers = [...financierMap.values()]
    .sort((a, b) => b.pembiayaan - a.pembiayaan)
    .slice(0, 5)

  const totalCagaran = (tanahData ?? []).reduce(
    (sum, t) => sum + (Number((t as { anggaran_nilaian: number | null }).anggaran_nilaian) || 0),
    0
  )

  return {
    totalPembiayaan,
    totalTunggakan,
    totalCagaran,
    facilityCount: rows.length,
    statusCounts,
    statusCountsByKategori,
    categoryCounts,
    overdueList,
    monthlyTrend: buildMonthlyTrend(rows),
    topFinanciers,
  }
}

function normalizeRpc(raw: unknown): DashboardMetrics {
  const data = (raw ?? {}) as Record<string, unknown>

  const totals = (data.totals ?? {}) as Record<string, unknown>
  const statusCounts = toStatusCounts(data.statusCounts)
  const statusCountsByKategori = emptyStatusCountsByKategori()
  statusCountsByKategori.all = { ...statusCounts }

  const statusByKategori = (data.statusByKategori ?? []) as Array<
    Record<string, unknown>
  >
  for (const item of statusByKategori) {
    const key = String(item.kategori ?? '')
    if (key in statusCountsByKategori) {
      statusCountsByKategori[key] = toStatusCounts(item)
    }
  }

  const categoryCounts: DashboardMetrics['categoryCounts'] = {
    jv_syarikat: { ...EMPTY_CATEGORY_COUNTS.jv_syarikat },
    jv_tanah: { ...EMPTY_CATEGORY_COUNTS.jv_tanah },
    pinjaman_individu: { ...EMPTY_CATEGORY_COUNTS.pinjaman_individu },
  }
  const categories = (data.categories ?? []) as Array<Record<string, unknown>>
  for (const item of categories) {
    const key = String(item.kategori ?? '') as FinancingKategori
    if (key in categoryCounts) {
      categoryCounts[key] = {
        count: Number(item.count) || 0,
        pembiayaan: Number(item.pembiayaan) || 0,
        tunggakan: Number(item.tunggakan) || 0,
      }
    }
  }

  const overdueList = ((data.overdue ?? []) as Array<Record<string, unknown>>).map(
    (item) => ({
      id: String(item.id ?? ''),
      kod_rujukan: String(item.kod_rujukan ?? ''),
      nama_peminjam: String(item.nama_peminjam ?? ''),
      pembiaya_modal: String(item.pembiaya_modal ?? ''),
      jumlah_pembiayaan: Number(item.jumlah_pembiayaan) || 0,
      kategori: String(item.kategori ?? ''),
      jumlah_tunggakan_semasa: Number(item.jumlah_tunggakan_semasa) || 0,
      jumlah_waive_md:
        item.jumlah_waive_md == null ? null : Number(item.jumlah_waive_md),
      status_fasiliti: String(item.status_fasiliti ?? ''),
    })
  )

  const topFinanciers = (
    (data.topFinanciers ?? []) as Array<Record<string, unknown>>
  ).map((item) => ({
    nama: String(item.nama ?? ''),
    count: Number(item.count) || 0,
    pembiayaan: Number(item.pembiayaan) || 0,
    tunggakan: Number(item.tunggakan) || 0,
  }))

  const monthlyTrend = (
    (data.monthlyTrend ?? []) as Array<Record<string, unknown>>
  ).map((item) => {
    const d = new Date(String(item.month_start))
    return {
      label: Number.isNaN(d.getTime())
        ? String(item.month_start)
        : d.toLocaleString('ms-MY', { month: 'short', year: '2-digit' }),
      count: Number(item.count) || 0,
      pembiayaan: Number(item.pembiayaan) || 0,
      tunggakan: Number(item.tunggakan) || 0,
    }
  })

  return {
    totalPembiayaan: Number(totals.pembiayaan) || 0,
    totalTunggakan: Number(totals.tunggakan) || 0,
    totalCagaran: Number(data.totalCagaran) || 0,
    facilityCount: Number(totals.jumlah) || 0,
    statusCounts,
    statusCountsByKategori,
    categoryCounts,
    overdueList,
    monthlyTrend,
    topFinanciers,
  }
}

const METRICS_TTL_SECONDS = 30

function metricsCacheKey(role: UserRole, kategori: string | null): string {
  return `dash:metrics:v2:${role}:${kategori ?? 'all'}`
}

/**
 * Buang cache metrik semua role/kategori. Dipanggil selepas mutasi yang
 * mengubah agregat (fasiliti, bayaran, tanah JV) supaya dashboard terus
 * memaparkan nilai terbaru.
 */
export async function invalidateDashboardMetricsCache(): Promise<void> {
  await cacheDelByPrefix('dash:metrics:')
}

/**
 * Ambil semua metrik dashboard dalam satu panggilan RPC.
 * Jika migration 031 belum di-apply, fallback ke pengiraan baris (laluan lama)
 * supaya dashboard tetap berfungsi.
 *
 * Hasil di-cache di Redis (30s) mengikut role + kategori. Role disertakan
 * dalam key kerana RLS boleh mengecilkan set baris mengikut peranan.
 */
export async function getDashboardMetrics(
  supabase: SupabaseClient,
  kategori: string | null,
  role: UserRole
): Promise<DashboardMetrics> {
  const key = metricsCacheKey(role, kategori)
  const cached = await cacheGet<DashboardMetrics>(key)
  if (cached) return cached

  const { data, error } = await supabase.rpc('dashboard_metrics', {
    p_kategori: kategori,
  })

  let metrics: DashboardMetrics
  if (!error && data) {
    metrics = normalizeRpc(data)
  } else {
    if (error && error.code !== '42883' && error.code !== 'PGRST202') {
      console.error('[getDashboardMetrics] RPC error, falling back:', error.message)
    }
    metrics = await computeFromRows(supabase, kategori)
  }

  cacheSetInBackground(key, metrics, METRICS_TTL_SECONDS)
  return metrics
}
