import '@/components/dashboard/registry-dashboard.css'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import type { UserRole } from '@/types'
import type { Metadata } from 'next'
import { getSessionUser } from '@/lib/auth/get-user'
import { getDashboardMetrics } from '@/lib/dashboard/metrics'
import { dashboardTypeToKategori, parseDashboardType } from '@/lib/dashboard-types'
import { LandOverview } from '@/components/dashboard/LandOverview'
import { AdminDashboardView } from '@/components/dashboard/views/AdminDashboardView'
import { ManagerDashboardView } from '@/components/dashboard/views/ManagerDashboardView'
import { OfficerDashboardView } from '@/components/dashboard/views/OfficerDashboardView'
import { ViewerDashboardView } from '@/components/dashboard/views/ViewerDashboardView'

// Revalidate setiap 30s — cukup fresh untuk KPI dashboard tanpa blocking
// setiap navigasi. Mutasi (edit fasiliti dll.) memanggil revalidatePath
// supaya cache dibatal serta-merta bila data berubah.
export const revalidate = 30

// Bentuk hasil fetch admin (users/audit) — dikongsi antara nilai kosong
// segera (bukan-admin) dan hasil sebenar (admin).
type AdminExtrasResult = [{ count: number | null }, { count: number | null }]

const EMPTY_ADMIN_EXTRAS: AdminExtrasResult = [{ count: 0 }, { count: 0 }]

const ROLE_DASHBOARD_CONFIG: Record<UserRole, { tabTitle: string }> = {
  superadmin: { tabTitle: 'Superadmin Command Center' },
  admin: { tabTitle: 'Executive Dashboard' },
  pengurus: { tabTitle: 'Management Dashboard' },
  pegawai_susulan: { tabTitle: 'Officer Workspace' },
  viewer: { tabTitle: 'Portfolio Overview' },
}

export async function generateMetadata(): Promise<Metadata> {
  // Q2: kongsi cache sesi dengan layout + page — tiada query tambahan.
  const session = await getSessionUser()
  if (!session) return { title: 'Dashboard' }

  const role = (session.userProfile.peranan as UserRole) || 'viewer'
  const config = ROLE_DASHBOARD_CONFIG[role] || ROLE_DASHBOARD_CONFIG.viewer
  return { title: config.tabTitle }
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>
}) {
  // Q2: sesi dikongsi cache dengan layout + metadata — 1x set query per request.
  const session = await getSessionUser()
  if (!session) redirect('/login')

  // Pecahan dashboard mengikut jenis (?type=).
  const activeType = parseDashboardType((await searchParams)?.type)
  const kategoriFilter = dashboardTypeToKategori(activeType)

  const currentUser = session.userProfile
  const userRole = (currentUser.peranan as UserRole) || 'viewer'
  const supabase = await createClient()

  // ─── Tab Tanah MD ───────────────────────────────────────────────────────────
  // Hanya tab ini perlukan senarai lot tanah — jangan fetch pada tab lain.
  if (activeType === 'tanah') {
    const { data: allTanah } = await supabase
      .from('tanah_jv')
      .select(
        'id, no_lot, negeri, daerah, bandar_mukim, tempat, luas_meter_persegi, anggaran_nilaian, dicipta_pada, dikemaskini_pada'
      )

    const tanahList = (allTanah ?? []) as Array<{
      id: string
      no_lot: string
      negeri: string | null
      daerah: string | null
      bandar_mukim: string | null
      tempat: string | null
      luas_meter_persegi: number | null
      anggaran_nilaian: number | null
      dicipta_pada: string
      dikemaskini_pada: string | null
    }>

    return <LandOverview lots={tanahList} />
  }

  // ─── 1. OFFICER DASHBOARD VIEW ──────────────────────────────────────────────
  if (userRole === 'pegawai_susulan') {
    const [{ data: assignedRows }, { data: officerSusulan }] = await Promise.all([
      supabase.from('fasiliti_pegawai').select('fasiliti_id').eq('user_id', currentUser.id),
      supabase
        .from('susulan')
        .select('id, fasiliti_id, tarikh_susulan, catatan, status_kelulusan')
        .eq('dicatat_oleh', currentUser.id)
        .order('tarikh_susulan', { ascending: false })
        .limit(6),
    ])

    const assignedIds = (assignedRows ?? []).map((r) => r.fasiliti_id)

    let assignedQuery = supabase
      .from('fasiliti')
      .select(
        'id, kod_rujukan, nama_peminjam, kategori, pembiaya_modal, jumlah_pembiayaan, jumlah_tunggakan_semasa, jumlah_waive_md, status_fasiliti, dicipta_pada, dikemaskini_pada'
      )
      .in(
        'id',
        assignedIds.length ? assignedIds : ['00000000-0000-0000-0000-000000000000']
      )
    if (kategoriFilter) assignedQuery = assignedQuery.eq('kategori', kategoriFilter)

    const { data: assignedFasiliti } = await assignedQuery

    // Ikut tab jenis: hanya susulan bagi fasiliti dalam tapisan semasa.
    const visibleIds = new Set((assignedFasiliti ?? []).map((f) => f.id))
    const recentSusulan = (officerSusulan ?? [])
      .filter((s) => visibleIds.has(s.fasiliti_id))
      .map((s) => {
        const matchF = (assignedFasiliti ?? []).find((f) => f.id === s.fasiliti_id)
        return {
          ...s,
          kod_rujukan: matchF?.kod_rujukan,
          nama_peminjam: matchF?.nama_peminjam,
        }
      })

    return (
      <OfficerDashboardView
        user={currentUser}
        assignedFasiliti={assignedFasiliti ?? []}
        recentSusulan={recentSusulan}
      />
    )
  }

  // ─── 2. METRIK AGREGAT (satu RPC) ───────────────────────────────────────────
  // Q4: fetch admin extras serentak dengan metrik.
  const needsAdminExtras = userRole === 'admin' || userRole === 'superadmin'
  const adminExtrasPromise: Promise<AdminExtrasResult> = needsAdminExtras
    ? Promise.all([
        supabase.from('users').select('*', { count: 'exact', head: true }),
        supabase.from('log_audit').select('*', { count: 'exact', head: true }),
      ])
    : Promise.resolve(EMPTY_ADMIN_EXTRAS)

  const [metrics, adminExtras] = await Promise.all([
    getDashboardMetrics(supabase, kategoriFilter, userRole),
    adminExtrasPromise,
  ])

  const {
    totalPembiayaan,
    totalTunggakan,
    totalCagaran,
    facilityCount,
    statusCounts,
    statusCountsByKategori,
    categoryCounts,
    overdueList,
    monthlyTrend,
    topFinanciers,
  } = metrics

  const categoryData = [
    {
      name: 'Summary JV 1 (Company)',
      key: 'jv1',
      href: '/dashboard/summary/jv1',
      ...categoryCounts.jv_syarikat,
    },
    {
      name: 'Land JV',
      key: 'jv2',
      href: '/dashboard/summary/jv2',
      ...categoryCounts.jv_tanah,
    },
    {
      name: 'Personal Loan',
      key: 'jv3',
      href: '/dashboard/summary/jv3',
      ...categoryCounts.pinjaman_individu,
    },
  ]

  const statusData = [
    { label: 'Active', key: 'aktif', count: statusCounts.aktif, color: 'var(--color-brand)' },
    {
      label: 'Overdue',
      key: 'tertunggak',
      count: statusCounts.tertunggak,
      color: 'var(--color-warning)',
    },
    {
      label: 'Legal Action',
      key: 'tindakan_guaman',
      count: statusCounts.tindakan_guaman,
      color: 'var(--color-danger)',
    },
    {
      label: 'Completed',
      key: 'selesai',
      count: statusCounts.selesai,
      color: 'var(--color-text-tertiary)',
    },
  ]

  // ─── KPI (derived metrics) ──────────────────────────────────────────────────
  const activeCount = statusCounts.aktif
  const overdueCount = statusCounts.tertunggak
  const legalCount = statusCounts.tindakan_guaman
  const arrearsRatio = totalPembiayaan > 0 ? (totalTunggakan / totalPembiayaan) * 100 : 0
  const collectionRate = totalPembiayaan > 0 ? (1 - totalTunggakan / totalPembiayaan) * 100 : 0
  const avgFinancing = facilityCount > 0 ? totalPembiayaan / facilityCount : 0
  const maxFinancierExposure = topFinanciers[0]?.pembiayaan || 1

  // ─── 3. VIEWER DASHBOARD VIEW ────────────────────────────────────────────────
  if (userRole === 'viewer') {
    return (
      <ViewerDashboardView
        totalPembiayaan={totalPembiayaan}
        totalTunggakan={totalTunggakan}
        totalCagaran={totalCagaran}
        facilityCount={facilityCount}
        statusCounts={statusCounts}
        statusCountsByKategori={statusCountsByKategori}
        categoryData={categoryData}
        statusData={statusData}
        monthlyTrend={monthlyTrend}
      />
    )
  }

  // ─── 4. MANAGER DASHBOARD VIEW ───────────────────────────────────────────────
  if (userRole === 'pengurus') {
    return (
      <ManagerDashboardView
        totalPembiayaan={totalPembiayaan}
        totalTunggakan={totalTunggakan}
        totalCagaran={totalCagaran}
        statusCounts={statusCounts}
        statusCountsByKategori={statusCountsByKategori}
        categoryData={categoryData}
        statusData={statusData}
        overdueList={overdueList}
        monthlyTrend={monthlyTrend}
      />
    )
  }

  // ─── 5. ADMIN DASHBOARD VIEW (Default) ──────────────────────────────────────
  const [{ count: usersCount }, { count: auditCount }] = adminExtras

  return (
    <AdminDashboardView
      totalPembiayaan={totalPembiayaan}
      totalTunggakan={totalTunggakan}
      totalCagaran={totalCagaran}
      usersCount={usersCount ?? 0}
      auditCount={auditCount ?? 0}
      facilityCount={facilityCount}
      statusCountsByKategori={statusCountsByKategori}
      categoryData={categoryData}
      statusData={statusData}
      overdueList={overdueList}
      kpi={{
        arrearsRatio,
        collectionRate,
        activeCount,
        overdueCount,
        legalCount,
        avgFinancing,
      }}
      topFinanciers={topFinanciers}
      maxFinancierExposure={maxFinancierExposure}
      monthlyTrend={monthlyTrend}
    />
  )
}
