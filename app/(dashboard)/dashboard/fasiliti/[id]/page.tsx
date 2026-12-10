import { safeLampiranHref } from '@/lib/storage/limits'
import { assertPageAccess } from '@/lib/auth/access-control'
import type { UserRole } from '@/types'
import { DividenBreakdown } from '@/components/fasiliti/DividenBreakdown'
import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import { getSessionUser } from '@/lib/auth/get-user'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { Plus, Edit, FileText, Pencil } from 'lucide-react'
import { formatCurrency, formatDate } from '@/lib/utils'
import { facilityBalance, facilityGrossArrears, facilityProfit } from '@/lib/arrears'
import { hasPermission } from '@/lib/auth/permissions'
import { DeleteFasilitiButton } from '@/components/fasiliti/DeleteFasilitiButton'
import { SettleViaAssetButton } from '@/components/fasiliti/SettleViaAssetButton'
import { FinancingCalculator } from '@/components/fasiliti/FinancingCalculator'
import { DeleteSusulanButton } from '@/components/susulan/DeleteSusulanButton'
import { SusulanApprovalBadge, SusulanApprovalButtons } from '@/components/susulan/SusulanApproval'
import { AssignPegawaiModal } from '@/components/fasiliti/AssignPegawaiModal'
import { BayaranForm } from '@/components/bayaran/BayaranForm'
import { EditBayaranButton } from '@/components/bayaran/EditBayaranButton'
import { DeleteBayaranButton } from '@/components/bayaran/DeleteBayaranButton'
import { PerbelanjaanForm } from '@/components/perbelanjaan/PerbelanjaanForm'
import { EditPerbelanjaanButton } from '@/components/perbelanjaan/EditPerbelanjaanButton'
import { DeletePerbelanjaanButton } from '@/components/perbelanjaan/DeletePerbelanjaanButton'
import { KadarDividen } from '@/components/table/KadarDividen'
import { BackButton } from '@/components/ui/back-button'
import type { Lampiran, Bayaran, Perbelanjaan } from '@/types'
import type { Metadata } from 'next'

const STATUS_LABELS = {
  aktif: 'Active',
  tertunggak: 'Overdue',
  tindakan_guaman: 'Legal Action',
  selesai: 'Completed',
} as const

const STATUS_STYLES = {
  aktif: 'bg-[var(--color-success-subtle)] text-[var(--color-success)]',
  tertunggak: 'bg-[var(--color-warning-subtle)] text-[var(--color-warning)]',
  tindakan_guaman: 'bg-[var(--color-danger-subtle)] text-[var(--color-danger)]',
  selesai: 'bg-[var(--color-border)] text-[var(--color-text-secondary)]',
} as const

const KATEGORI_LABELS = {
  jv_syarikat: 'Corporate JV',
  jv_tanah: 'Land JV',
  pinjaman_individu: 'Individual Loan',
} as const

const BAYARAN_JENIS_LABELS = {
  modal: 'Capital',
  dividen: 'Dividend',
  caj_lewat: 'Late charge',
  lain: 'Others',
  na: 'N/A',
} as const

const BAYARAN_KAEDAH_LABELS = {
  internet_banking: 'Internet Banking',
  tunai: 'Cash',
  cek: 'Cheque',
  lain: 'Others',
} as const

// generateMetadata dan page berjalan dalam request yang sama — React cache
// memastikan baris fasiliti hanya difetch sekali (bukan dua roundtrip DB).
const getFasilitiForPage = cache(async (id: string) => {
  const supabase = await createClient()
  // Nama perekod waiver MD di-embed (hint ikut kolum waive_md_oleh) — sebelum
  // ini satu query users berasingan SELEPAS semua data siap.
  const { data } = await supabase
    .from('fasiliti')
    .select('*, waive_md_oleh_user:users!waive_md_oleh(nama)')
    .eq('id', id)
    .single()
  return data
})

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const data = await getFasilitiForPage(id)

  return {
    title: data ? `${data.kod_rujukan} — ${data.nama_peminjam}` : 'Facility',
  }
}

export default async function FasilitiDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const session = await getSessionUser()
  if (!session) redirect('/login')
  const userProfile = session.userProfile
  await assertPageAccess(userProfile.id, userProfile.peranan as UserRole, '/dashboard/fasiliti')

  // ─── Role-based facility access guard ────────────────────────────────────────
  // Pegawai Susulan can ONLY access facilities assigned to them.
  // Semakan dijalankan serentak dengan fetch data di bawah (bukan gelombang
  // berasingan). Data tetap dibaca di bawah RLS pengguna, dan redirect berlaku
  // sebelum apa-apa dirender.
  const assignmentPromise =
    userProfile.peranan === 'pegawai_susulan'
      ? (async () => {
          const { data } = await supabase
            .from('fasiliti_pegawai')
            .select('fasiliti_id')
            .eq('fasiliti_id', id)
            .eq('user_id', userProfile.id)
            .maybeSingle()
          return data !== null
        })()
      : Promise.resolve(true)

  // Fetch fasiliti + susulan + bayaran + pegawai assigned in parallel.
  // Timeline dihadkan 200 rekod terkini (susulan lama kekal dalam kronologi penuh).
  // NOTA prestasi: tiada count:exact (jimat agregat COUNT penuh). Lampiran
  // di-join terus dalam query susulan supaya tiada wave query kedua selepas ini.
  const SUSULAN_LIMIT = 200
  const [
    isAssigned,
    fasiliti,
    { data: susulanRows },
    { data: assignedPegawaiRows },
    { data: bayaranRows },
    { data: belanjaRows },
  ] = await Promise.all([
    assignmentPromise,
    getFasilitiForPage(id),
    supabase
      .from('susulan')
      .select('*, dicatat_oleh_user:users!susulan_dicatat_oleh_fkey(nama), lampiran(*)')
      .eq('fasiliti_id', id)
      .order('tarikh_susulan', { ascending: true })
      .limit(SUSULAN_LIMIT),
    supabase
      .from('fasiliti_pegawai')
      .select('user_id, user:users(id, nama, emel, peranan)')
      .eq('fasiliti_id', id),
    supabase
      .from('bayaran')
      .select('*, dicatat_oleh_user:users(nama)')
      .eq('fasiliti_id', id)
      .order('tarikh_bayar', { ascending: false }),
    supabase
      .from('perbelanjaan')
      .select('*, dicatat_oleh_user:users(nama)')
      .eq('fasiliti_id', id)
      .order('tarikh', { ascending: false }),
  ])

  if (!isAssigned) redirect('/dashboard/fasiliti')
  if (!fasiliti) notFound()

  const susulan = susulanRows ?? []
  const susulanCapped = susulan.length >= SUSULAN_LIMIT

  const canEdit = hasPermission(userProfile.peranan, 'edit_fasiliti')
  const canDelete = hasPermission(userProfile.peranan, 'padam_fasiliti')
  const canAddSusulan = hasPermission(userProfile.peranan, 'tambah_susulan')
  const canAddBayaran = hasPermission(userProfile.peranan, 'tambah_bayaran')
  const canEditBayaran = hasPermission(userProfile.peranan, 'edit_bayaran')
  const canPadamBayaran = hasPermission(userProfile.peranan, 'padam_bayaran')
  const canAddBelanja = hasPermission(userProfile.peranan, 'tambah_perbelanjaan')
  const canEditBelanja = hasPermission(userProfile.peranan, 'edit_perbelanjaan')
  const canPadamBelanja = hasPermission(userProfile.peranan, 'padam_perbelanjaan')
  const canExport = hasPermission(userProfile.peranan, 'jana_kronologi')

  const bayaranList = (bayaranRows ?? []) as (Bayaran & {
    dicatat_oleh_user?: { nama: string } | null
  })[]
  const totalBayar = bayaranList.reduce((s, b) => s + (Number(b.jumlah) || 0), 0)
  const grossArrears = facilityGrossArrears(fasiliti)
  const bakiSemasa = facilityBalance(fasiliti, totalBayar)


  const belanjaList = (belanjaRows ?? []) as (Perbelanjaan & {
    dicatat_oleh_user?: { nama: string } | null
  })[]
  // Berapa keluar (duit syarikat) vs berapa JV dah bayar balik — baki ialah
  // jumlah nak suruh JV bayar. Dikira di app, tidak disimpan.
  const totalKeluar = belanjaList.reduce((s, b) => s + (Number(b.jumlah_keluar) || 0), 0)
  const totalBayarBelanja = belanjaList.reduce((s, b) => s + (Number(b.jumlah_bayar) || 0), 0)
  const bakiTuntut = totalKeluar - totalBayarBelanja

  // Nama perekod waiver MD (jika ada) — sudah di-embed dalam getFasilitiForPage.
  const waiveOlehNama =
    (fasiliti.waive_md_oleh_user as { nama?: string } | null)?.nama ?? null

  // NOTA prestasi (No.3c): senarai pegawai TIDAK difetch di sini lagi —
  // AssignPegawaiModal ambil sendiri bila dibuka. Jimat 1 query setiap
  // lawatan detail page (majoriti tidak buka modal).
  const assignedPegawaiIds = (assignedPegawaiRows ?? []).map((r) => r.user_id)
  const assignedPegawaiList = (assignedPegawaiRows ?? []).flatMap((r) => r.user).filter(Boolean)

  return (
    <div className="space-y-5 max-w-4xl">
      {/* Back + title — tajuk sentiasa dapat lebar penuh supaya tidak tersepit
          sebaris-per-kata; barisan tindakan duduk di bawahnya dan wrap kemas. */}
      <div className="flex items-start gap-3">
        <BackButton
          fallbackHref={`/dashboard/fasiliti?kategori=${fasiliti.kategori}`}
          ariaLabel="Back to facilities"
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-[13px] font-semibold text-[var(--color-brand)] bg-[var(--color-brand-subtle)] px-2.5 py-1 rounded-lg">
              {fasiliti.kod_rujukan}
            </span>
            <span
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${STATUS_STYLES[fasiliti.status_fasiliti as keyof typeof STATUS_STYLES]}`}
            >
              {STATUS_LABELS[fasiliti.status_fasiliti as keyof typeof STATUS_LABELS]}
            </span>
            {fasiliti.status_fasiliti === 'selesai' && fasiliti.cara_selesai === 'melalui_aset' && (
              <span
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
                title="Settled because the collateral became an asset (transferred to nominee / sold)"
              >
                Settled via Asset
              </span>
            )}
            {fasiliti.status_fasiliti === 'selesai' &&
              fasiliti.cara_selesai === 'bayaran_penuh' && (
                <span
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-[var(--color-surface-raised)] text-[var(--color-text-secondary)] border border-[var(--color-border)]"
                  title="Settled because the borrower paid everything"
                >
                  Paid in Full
                </span>
              )}
            {Number(fasiliti.jumlah_waive_md) > 0 && (
              <span
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                title={`Waived by MD: ${formatCurrency(Number(fasiliti.jumlah_waive_md))} — recorded only, not deducted from the arrears balance`}
              >
                Waived by MD · {formatCurrency(Number(fasiliti.jumlah_waive_md))}
              </span>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--color-text-primary)] mt-2 text-balance break-words">
            {fasiliti.nama_peminjam}
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)] mt-1">
            {KATEGORI_LABELS[fasiliti.kategori as keyof typeof KATEGORI_LABELS]} ·{' '}
            {fasiliti.pembiaya_modal}
          </p>
          {assignedPegawaiList.length > 0 && (
            <p className="text-xs text-[var(--color-text-tertiary)] mt-1.5 flex items-center gap-1.5 flex-wrap">
              <span>Assigned Officers:</span>
              {assignedPegawaiList.map((p) => (
                <span
                  key={p.id}
                  className="font-medium text-[var(--color-text-secondary)] bg-[var(--color-surface-raised)] border border-[var(--color-border)] px-2 py-0.5 rounded-full text-[11px]"
                >
                  {p.nama}
                </span>
              ))}
            </p>
          )}
        </div>
      </div>
      {/* Actions — baris sendiri: Edit utama, selebihnya ghost kemas */}
      <div className="flex flex-wrap items-center gap-2">
        {canEdit && <AssignPegawaiModal fasilitiId={id} assignedPegawaiIds={assignedPegawaiIds} />}
        {canExport && (
          <Link
            href={`/dashboard/fasiliti/${id}/kronologi`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-text-primary)] hover:bg-[var(--color-surface-raised)] transition-colors"
          >
            <FileText size={14} />
            Chronology
          </Link>
        )}
        <FinancingCalculator
          jumlahPembiayaan={fasiliti.jumlah_pembiayaan}
          kadarDividen={fasiliti.kadar_dividen}
          kategori={fasiliti.kategori}
        />
        {canEdit && fasiliti.status_fasiliti !== 'selesai' && (
          <SettleViaAssetButton
            fasilitiId={id}
            kodRujukan={fasiliti.kod_rujukan}
            defaultPenama={fasiliti.penama_aset}
            defaultPindahmilik={fasiliti.status_pindahmilik}
          />
        )}
        {canEdit && (
          <Link
            href={`/dashboard/fasiliti/${id}/edit`}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--color-brand)] text-white text-sm font-semibold hover:bg-[var(--color-brand-hover)] active:scale-[0.98] transition-all shadow-sm shadow-[var(--color-brand)]/25"
          >
            <Edit size={14} />
            Edit
          </Link>
        )}
        {canDelete && <DeleteFasilitiButton fasilitiId={id} kodRujukan={fasiliti.kod_rujukan} />}
      </div>

      {/* ── Top stat cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          {
            label: 'Total Capital Financing (A)',
            value: formatCurrency(fasiliti.jumlah_pembiayaan),
          },
          {
            label:
              fasiliti.kategori === 'pinjaman_individu'
                ? 'Outstanding Balance (C)'
                : 'Outstanding Balance (E)',
            value: formatCurrency(Math.max(0, bakiSemasa)),
            highlight: bakiSemasa > 0,
          },
          { label: 'Start Date', value: formatDate(fasiliti.tarikh_mula) },
          {
            label: 'End Date',
            value: fasiliti.tarikh_tamat ? formatDate(fasiliti.tarikh_tamat) : '—',
          },
        ].map((item) => (
          <div
            key={item.label}
            className="bg-[var(--color-surface)] rounded-[var(--radius-lg)] border border-[var(--color-border)] p-4 min-w-0 flex flex-col justify-between"
          >
            <p
              className="text-xs text-[var(--color-text-tertiary)] uppercase tracking-wider mb-1 leading-snug"
              title={item.label}
            >
              {item.label}
            </p>
            <p
              className={`text-sm sm:text-base font-semibold tabular-nums truncate min-w-0 ${item.highlight ? 'text-[var(--color-danger)]' : 'text-[var(--color-text-primary)]'}`}
              title={item.value}
            >
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* ── Maklumat Pembiayaan Modal ── */}
      <div className="bg-[var(--color-surface)] rounded-[var(--radius-lg)] border border-[var(--color-border)] p-5 space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-tertiary)] border-b border-[var(--color-border)] pb-2">
          Capital Financing Information
        </p>
        <InfoRow label="Capital Funder" value={fasiliti.pembiaya_modal} />
        {fasiliti.kategori === 'jv_tanah' ? (
          <InfoRow label="Contractor Name" value={fasiliti.nama_peminjam} />
        ) : (
          <InfoRow label="Borrower Name" value={fasiliti.nama_peminjam} />
        )}
        <InfoRow
          label="Total Capital Financing "
          value={formatCurrency(fasiliti.jumlah_pembiayaan)}
          highlight
        />

        {/* JV1 / JV3: structured dividend / profit-sharing period */}
        {fasiliti.kategori !== 'jv_tanah' &&
          !fasiliti.penerima_dividen?.length &&
          (Number(fasiliti.dividen_bulanan) > 0 ||
            Number(fasiliti.jumlah_dividen_tempoh) > 0) && (
            <>
              {Number(fasiliti.dividen_bulanan) > 0 && (
                <InfoRow
                  label={
                    fasiliti.kategori === 'jv_syarikat'
                      ? 'Dividend per Month'
                      : 'Profit Sharing per Month'
                  }
                  value={formatCurrency(Number(fasiliti.dividen_bulanan))}
                />
              )}
              {fasiliti.tempoh_dividen_bulan && (
                <InfoRow
                  label="Period"
                  value={`${fasiliti.tempoh_dividen_bulan} months`}
                />
              )}
              {Number(fasiliti.jumlah_dividen_tempoh) > 0 && (
                <InfoRow
                  label={`Total for Period${
                    fasiliti.tempoh_dividen_bulan
                      ? ` (${fasiliti.tempoh_dividen_bulan} months)`
                      : ''
                  }`}
                  value={formatCurrency(Number(fasiliti.jumlah_dividen_tempoh))}
                  highlight
                />
              )}
            </>
          )}

        {fasiliti.kategori !== 'jv_tanah' && !!fasiliti.penerima_dividen?.length && (
          <DividenBreakdown recipients={fasiliti.penerima_dividen} />
        )}
        {/* JV1 / JV3: legacy free-text notes */}
        {fasiliti.kategori !== 'jv_tanah' && fasiliti.kadar_dividen && (
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-1 sm:gap-4 py-1.5 border-b border-slate-100/80 last:border-0">
            <span className="text-xs font-medium text-[var(--color-text-tertiary)] uppercase tracking-wide min-w-0 shrink-0 sm:w-52">
              {fasiliti.kategori === 'jv_syarikat' ? 'Dividend Notes' : 'Profit Sharing Notes'}
            </span>
            <span className="text-sm sm:text-right min-w-0 flex-1 sm:max-w-[60%]">
              <KadarDividen value={fasiliti.kadar_dividen} compact />
            </span>
          </div>
        )}
        {/* JV2: Perkongsian Keuntungan as numeric B */}
        {fasiliti.kategori === 'jv_tanah' && fasiliti.perkongsian_keuntungan > 0 && (
          <InfoRow
            label="Profit Sharing (RM) — B"
            value={formatCurrency(fasiliti.perkongsian_keuntungan)}
          />
        )}
        {/* JV3: Bayaran Tambahan as B */}
        {fasiliti.kategori === 'pinjaman_individu' && fasiliti.bayaran_tambahan > 0 && (
          <InfoRow
            label="Additional Payment (RM) - record only"
            value={formatCurrency(fasiliti.bayaran_tambahan)}
          />
        )}
      </div>

      <div className="bg-[var(--color-surface)] rounded-[var(--radius-lg)] border border-[var(--color-border)] p-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-tertiary)] border-b border-[var(--color-border)] pb-2 mb-4">Balance Calculation</p>
        <div className="space-y-2">
          <BreakdownRow label="Capital Financing (A)" value={formatCurrency(fasiliti.jumlah_pembiayaan)} />
          <BreakdownRow label="Dividend / Profit Sharing (B)" value={formatCurrency(facilityProfit(fasiliti))} />
          <BreakdownRow label="Total (A + B)" value={formatCurrency(Number(fasiliti.jumlah_pembiayaan) + facilityProfit(fasiliti))} />
          <BreakdownRow label="Paid Payment" value={`- ${formatCurrency(totalBayar)}`} />
          <div className="flex items-center justify-between text-sm pt-2 border-t border-[var(--color-border)] gap-4">
            <span className="font-semibold">Outstanding Balance (A + B - Paid Payment)</span>
            <span className="font-semibold tabular-nums">{formatCurrency(bakiSemasa)}</span>
          </div>
          {fasiliti.status_fasiliti === 'selesai' && <p className="text-xs text-[var(--color-text-secondary)]">Completed facility: outstanding balance is cleared.</p>}
        </div>
      </div>

      {/* ── Waived by MD ── */}
      {Number(fasiliti.jumlah_waive_md) > 0 && (
        <div className="bg-[var(--color-surface)] rounded-[var(--radius-lg)] border border-amber-500/30 p-5 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-tertiary)] border-b border-[var(--color-border)] pb-2">
            Waived by MD
          </p>
          <InfoRow
            label="Waiver Amount"
            value={formatCurrency(Number(fasiliti.jumlah_waive_md))}
            highlight
          />
          <InfoRow
            label="Outstanding Balance (waiver recorded separately)"
            value={formatCurrency(bakiSemasa)}
          />
          {fasiliti.sebab_waive_md && (
            <InfoRow label="Reason" value={fasiliti.sebab_waive_md} />
          )}
          {(waiveOlehNama || fasiliti.waive_md_pada) && (
            <InfoRow
              label="Recorded By"
              value={[
                waiveOlehNama,
                fasiliti.waive_md_pada ? formatDate(fasiliti.waive_md_pada, 'dd/MM/yyyy') : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            />
          )}
        </div>
      )}

      {/* ── Maklumat Hartanah / Cagaran Aset ── */}
      {(fasiliti.ringkasan_cagaran ||
        fasiliti.penama_aset ||
        fasiliti.status_pindahmilik ||
        fasiliti.nilai_cagaran) && (
        <div className="bg-[var(--color-surface)] rounded-[var(--radius-lg)] border border-[var(--color-border)] p-5 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-tertiary)] border-b border-[var(--color-border)] pb-2">
            {fasiliti.kategori === 'jv_tanah'
              ? 'Property Information'
              : 'Asset Collateral Information'}
          </p>
          {fasiliti.ringkasan_cagaran && (
            <p className="text-sm text-[var(--color-text-primary)] leading-relaxed whitespace-pre-wrap">
              {fasiliti.ringkasan_cagaran}
            </p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
            {fasiliti.nilai_cagaran && (
              <div>
                <p className="text-xs text-[var(--color-text-tertiary)] mb-0.5">
                  Estimated Value (RM)
                </p>
                <p className="text-sm font-semibold tabular-nums text-[var(--color-text-primary)]">
                  {formatCurrency(fasiliti.nilai_cagaran)}
                </p>
              </div>
            )}
            {fasiliti.penama_aset && (
              <div>
                <p className="text-xs text-[var(--color-text-tertiary)] mb-0.5">Asset Nominee</p>
                <p className="text-sm font-medium text-[var(--color-text-primary)]">
                  {fasiliti.penama_aset}
                </p>
              </div>
            )}
            {fasiliti.status_pindahmilik && (
              <div>
                <p className="text-xs text-[var(--color-text-tertiary)] mb-0.5">
                  Asset Transfer / Sale Status
                </p>
                <p className="text-sm text-[var(--color-text-primary)]">
                  {fasiliti.status_pindahmilik}
                </p>
              </div>
            )}
          </div>
          {/* JV2 specific: sale price */}
          {fasiliti.kategori === 'jv_tanah' && fasiliti.harga_jualan && (
            <div>
              <p className="text-xs text-[var(--color-text-tertiary)] mb-0.5">Sale Price / Type</p>
              <p className="text-sm font-medium text-[var(--color-text-primary)]">
                {fasiliti.harga_jualan}
              </p>
            </div>
          )}
          {/* JV2 project year */}
          {fasiliti.kategori === 'jv_tanah' && fasiliti.tahun_projek && (
            <div>
              <p className="text-xs text-[var(--color-text-tertiary)] mb-0.5">Project Year</p>
              <p className="text-sm font-medium text-[var(--color-text-primary)]">
                {fasiliti.tahun_projek}
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── Catatan ── */}
      {fasiliti.catatan_am && (
        <div className="bg-[var(--color-surface)] rounded-[var(--radius-lg)] border border-[var(--color-border)] p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-tertiary)] mb-2">
            Notes
          </p>
          <p className="text-sm text-[var(--color-text-primary)] whitespace-pre-wrap leading-relaxed">
            {fasiliti.catatan_am}
          </p>
        </div>
      )}

      {/* ── Bayaran & Baki ── */}
      <div className="bg-[var(--color-surface)] rounded-[var(--radius-lg)] border border-[var(--color-border)] p-5">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] pb-3 mb-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-tertiary)]">
            Payments &amp; Balance
            <span className="ml-2 font-normal normal-case tracking-normal">
              ({bayaranList.length} records)
            </span>
          </p>
          {canAddBayaran && <BayaranForm fasilitiId={id} />}
        </div>

        <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-3 mb-4">
          <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] p-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-tertiary)]">
              Arrears (E) = A + B
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums leading-none break-words text-[var(--color-text-primary)]">
              {formatCurrency(grossArrears)}
            </p>
          </div>
          <div className="rounded-[var(--radius-md)] border border-emerald-500/20 bg-emerald-50/50 p-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
              Total paid
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums leading-none break-words text-emerald-600">
              {formatCurrency(totalBayar)}
            </p>
          </div>
          <div className="rounded-[var(--radius-md)] border border-[var(--color-danger)]/20 bg-[var(--color-danger-subtle)]/30 p-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-danger)]">
              Balance (E − paid)
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums leading-none break-words text-[var(--color-danger)]">
              {formatCurrency(bakiSemasa)}
            </p>
          </div>
        </div>

        {bayaranList.length === 0 ? (
          <p className="text-sm text-[var(--color-text-tertiary)] text-center py-4">
            No payment records yet.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--color-border)] border-t border-[var(--color-border)]">
            {bayaranList.map((b) => (
              <li key={b.id} className="py-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold tabular-nums text-emerald-600">
                      {formatCurrency(b.jumlah)}
                    </span>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full border border-[var(--color-border)] text-[var(--color-text-secondary)]">
                      {BAYARAN_JENIS_LABELS[b.jenis] ?? b.jenis}
                    </span>
                    {b.kaedah_bayaran && (
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[var(--color-brand-subtle)] text-[var(--color-brand)]">
                        {b.kaedah_bayaran === 'lain' && b.kaedah_bayaran_lain
                          ? `Others: ${b.kaedah_bayaran_lain}`
                          : (BAYARAN_KAEDAH_LABELS[b.kaedah_bayaran] ?? b.kaedah_bayaran)}
                      </span>
                    )}
                    <span className="text-xs text-[var(--color-text-tertiary)]">
                      {formatDate(b.tarikh_bayar, 'dd/MM/yyyy')}
                    </span>
                  </div>
                  {b.catatan && (
                    <p className="mt-1 text-sm text-[var(--color-text-primary)] break-words">
                      {b.catatan}
                    </p>
                  )}
                  <p className="mt-0.5 text-[11px] text-[var(--color-text-tertiary)]">
                      Recorded by {b.dicatat_oleh_user?.nama ?? '—'}
                  </p>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  {canEditBayaran &&
                    (userProfile.peranan !== 'pegawai_susulan' ||
                      b.dicatat_oleh === userProfile.id) && <EditBayaranButton bayaran={b} />}
                  {canPadamBayaran && (
                    <DeleteBayaranButton
                      bayaranId={b.id}
                      fasilitiId={id}
                      label={`${formatCurrency(b.jumlah)} (${formatDate(b.tarikh_bayar, 'dd/MM/yyyy')})`}
                    />
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* ── Perbelanjaan Projek ── */}
      <div className="bg-[var(--color-surface)] rounded-[var(--radius-lg)] border border-[var(--color-border)] p-5">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] pb-3 mb-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-tertiary)]">
            Project Expenses
            <span className="ml-2 font-normal normal-case tracking-normal">
              ({belanjaList.length} records)
            </span>
          </p>
          {canAddBelanja && <PerbelanjaanForm fasilitiId={id} />}
        </div>

        <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-3 mb-4">
          <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] p-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-tertiary)]">
              Total spent
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums leading-none break-words text-[var(--color-text-primary)]">
              {formatCurrency(totalKeluar)}
            </p>
          </div>
          <div className="rounded-[var(--radius-md)] border border-emerald-500/20 bg-emerald-50/50 p-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
              JV repaid
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums leading-none break-words text-emerald-600">
              {formatCurrency(totalBayarBelanja)}
            </p>
          </div>
          <div className="rounded-[var(--radius-md)] border border-[var(--color-danger)]/20 bg-[var(--color-danger-subtle)]/30 p-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-danger)]">
              Claim from JV (balance)
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums leading-none break-words text-[var(--color-danger)]">
              {formatCurrency(bakiTuntut)}
            </p>
          </div>
        </div>

        {belanjaList.length === 0 ? (
          <p className="text-sm text-[var(--color-text-tertiary)] text-center py-4">
            No expense records yet.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--color-border)] border-t border-[var(--color-border)]">
            {belanjaList.map((b) => {
              const baki = (Number(b.jumlah_keluar) || 0) - (Number(b.jumlah_bayar) || 0)
              return (
                <li key={b.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[var(--color-text-primary)]">
                        {b.perkara}
                      </span>
                      <span className="text-xs text-[var(--color-text-tertiary)]">
                        {formatDate(b.tarikh, 'dd/MM/yyyy')}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs tabular-nums">
                      <span className="text-[var(--color-text-secondary)]">
                        Out:{' '}
                        <span className="font-bold text-[var(--color-text-primary)]">
                          {formatCurrency(Number(b.jumlah_keluar) || 0)}
                        </span>
                      </span>
                      <span className="text-emerald-600">
                        Paid:{' '}
                        <span className="font-bold">
                          {formatCurrency(Number(b.jumlah_bayar) || 0)}
                        </span>
                      </span>
                      <span className={baki > 0 ? 'text-[var(--color-danger)]' : 'text-[var(--color-text-tertiary)]'}>
                        Balance: <span className="font-bold">{formatCurrency(baki)}</span>
                      </span>
                    </div>
                    {b.catatan && (
                      <p className="mt-1 text-sm text-[var(--color-text-primary)] break-words">
                        {b.catatan}
                      </p>
                    )}
                    <p className="mt-0.5 text-[11px] text-[var(--color-text-tertiary)]">
                      Recorded by {b.dicatat_oleh_user?.nama ?? '—'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    {canEditBelanja &&
                      (userProfile.peranan !== 'pegawai_susulan' ||
                        b.dicatat_oleh === userProfile.id) && (
                        <EditPerbelanjaanButton perbelanjaan={b} />
                      )}
                    {canPadamBelanja && (
                      <DeletePerbelanjaanButton
                        perbelanjaanId={b.id}
                        fasilitiId={id}
                        label={`${b.perkara} (${formatCurrency(Number(b.jumlah_keluar) || 0)})`}
                      />
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {/* Susulan section */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-[var(--color-text-primary)]">
            Follow-up Chronology
            <span className="ml-2 text-sm font-normal text-[var(--color-text-tertiary)]">
              ({susulan.length}
              {susulanCapped ? '+' : ''} records
              {susulanCapped ? ' — full history in Chronology' : ''})
            </span>
          </h2>
          {canAddSusulan && (
            <Link
              href={`/dashboard/fasiliti/${id}/susulan/tambah`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-md)] bg-[var(--color-brand)] text-white text-sm font-medium hover:bg-[var(--color-brand-hover)] transition-colors shadow-[var(--shadow-sm)]"
            >
              <Plus size={14} />
              Add follow-up
            </Link>
          )}
        </div>

        {!susulan || susulan.length === 0 ? (
          <div className="bg-[var(--color-surface)] rounded-[var(--radius-lg)] border border-[var(--color-border)] border-dashed p-10 text-center">
            <p className="text-sm text-[var(--color-text-secondary)]">No follow-up records yet</p>
            {canAddSusulan && (
              <Link
                href={`/dashboard/fasiliti/${id}/susulan/tambah`}
                className="mt-2 inline-block text-sm text-[var(--color-brand)] hover:underline"
              >
                Add first follow-up
              </Link>
            )}
          </div>
        ) : (
          <div className="space-y-0 relative">
            {/* Timeline line */}
            <div className="absolute left-[15px] top-6 bottom-6 w-px bg-[var(--color-border)]" />

            {susulan.map((s, i) => (
              <div key={s.id} className="relative pl-10 pb-6 last:pb-0">
                {/* Timeline dot */}
                <div className="absolute left-0 top-1.5 w-[30px] h-[30px] rounded-full bg-[var(--color-surface)] border-2 border-[var(--color-brand-muted)] flex items-center justify-center">
                  <span className="text-[10px] font-semibold text-[var(--color-brand)]">
                    {i + 1}
                  </span>
                </div>

                <div className="bg-[var(--color-surface)] rounded-[var(--radius-lg)] border border-[var(--color-border)] p-4 shadow-[var(--shadow-sm)]">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-[var(--color-brand)] mb-1.5">
                        {formatDate(s.tarikh_susulan, 'dd MMMM yyyy')}
                      </p>
                      <div className="flex items-center gap-2 mb-1.5">
                        <SusulanApprovalBadge status={s.status_kelulusan} />
                        {(userProfile.peranan === 'superadmin' ||
                          userProfile.peranan === 'admin' ||
                          userProfile.peranan === 'pengurus') && (
                          <SusulanApprovalButtons
                            susulanId={s.id}
                            fasilitiId={id}
                            status={s.status_kelulusan}
                          />
                        )}
                      </div>
                      <p className="text-sm text-[var(--color-text-primary)] whitespace-pre-wrap leading-relaxed">
                        {s.catatan}
                      </p>
                    </div>
                    <div className="flex items-start gap-1 flex-shrink-0">
                      {/* edit permission check: superadmin/admin/pengurus always, pegawai_susulan only own */}
                      {(userProfile.peranan === 'superadmin' ||
                        userProfile.peranan === 'admin' ||
                        userProfile.peranan === 'pengurus' ||
                        (userProfile.peranan === 'pegawai_susulan' &&
                          s.dicatat_oleh === userProfile.id)) && (
                        <>
                          <Link
                            href={`/dashboard/fasiliti/${id}/susulan/${s.id}/edit`}
                            className="w-9 h-9 rounded-[var(--radius-sm)] flex items-center justify-center text-[var(--color-text-tertiary)] hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text-primary)] transition-colors"
                            title="Edit follow-up"
                          >
                            <Pencil size={13} />
                          </Link>
                          <DeleteSusulanButton
                            susulanId={s.id}
                            fasilitiId={id}
                            tarikh={formatDate(s.tarikh_susulan, 'dd/MM/yyyy')}
                          />
                        </>
                      )}
                      <p className="text-xs text-[var(--color-text-tertiary)] pt-1 ml-2">
                        {s.dicatat_oleh_user?.nama ?? '—'}
                      </p>
                    </div>
                  </div>

                  {/* Attachments */}
                  {s.lampiran && s.lampiran.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {s.lampiran.map((l: Lampiran) => (
                        <a
                          key={l.id}
                          href={safeLampiranHref(l.url_fail)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-[var(--color-brand)] hover:underline bg-[var(--color-brand-subtle)] px-2 py-1 rounded-full"
                        >
                          📎 {l.nama_asal}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function InfoRow({
  label,
  value,
  highlight,
}: {
  label: string
  value: string
  highlight?: boolean
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-1 sm:gap-4 py-1.5 border-b border-slate-100/80 last:border-0">
      <span className="text-xs font-medium text-[var(--color-text-tertiary)] uppercase tracking-wide min-w-0 shrink-0 sm:w-52">
        {label}
      </span>
      <span
        className={`text-sm sm:text-right min-w-0 break-words ${highlight ? 'font-semibold text-[var(--color-brand)]' : 'text-[var(--color-text-primary)]'}`}
      >
        {value}
      </span>
    </div>
  )
}

function BreakdownRow({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-[var(--color-text-secondary)]">{label}</span>
      <span
        className={`font-medium tabular-nums ${warn ? 'text-[var(--color-warning)]' : 'text-[var(--color-text-primary)]'}`}
      >
        {value}
      </span>
    </div>
  )
}
