import { createClient } from '@/lib/supabase/server'
import { assertPageAccess } from '@/lib/auth/access-control'
import type { UserRole } from '@/types'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Plus } from 'lucide-react'
import { formatRM } from '../_helpers'
import { effectiveArrears } from '@/lib/arrears'
import { JV1Table } from './JV1Table'
import { hasPermission } from '@/lib/auth/permissions'
import { getSessionUser } from '@/lib/auth/get-user'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Summary JV 1 — Company Joint Venture' }

export default async function SummaryJV1Page() {
  const supabase = await createClient()
  const session = await getSessionUser()
  if (!session) redirect('/login')
  const userProfile = session.userProfile
  await assertPageAccess(userProfile.id, userProfile.peranan as UserRole, '/dashboard/summary/jv1')

  const { data: fasiliti } = await supabase
    .from('fasiliti')
    .select(
      'id, kod_rujukan, pembiaya_modal, nama_peminjam, jumlah_pembiayaan, kadar_dividen, penerima_dividen, dividen_bulanan, tempoh_dividen_bulan, jumlah_dividen_tempoh, tunggakan_dividen, caj_lewat, bayaran_tambahan, jumlah_tunggakan_semasa, jumlah_waive_md, ringkasan_cagaran, nilai_cagaran, penama_aset, status_pindahmilik, status_fasiliti, catatan_am, dikemaskini_pada'
    )
    .eq('kategori', 'jv_syarikat')
    .order('dicipta_pada', { ascending: true })

  const rows = fasiliti ?? []

  const totalPembiayaan = rows.reduce((s, f) => s + (f.jumlah_pembiayaan ?? 0), 0)
  const totalTunggakan = rows.reduce((s, f) => s + effectiveArrears(f), 0)
  const canAdd = hasPermission(userProfile.peranan, 'tambah_fasiliti')

  return (
    <div className="space-y-5 max-w-[1600px]">
      {/* Header: Title + Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--color-border)] pb-4">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="w-8 h-8 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-raised)] transition-colors"
          >
            <ArrowLeft size={15} />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-tertiary)]">
                Company Joint Venture
              </span>
              <span className="text-xs text-[var(--color-text-tertiary)]">
                • {rows.length} Records
              </span>
            </div>
            <h1 className="text-lg font-bold tracking-tight text-[var(--color-text-primary)] mt-0.5">
              Summary JV 1
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap sm:flex-nowrap min-w-0">
          {/* Summary Metric Band */}
          <div className="hidden md:flex items-center gap-4 lg:gap-5 text-xs bg-[var(--color-surface)] border border-[var(--color-border)] px-3.5 py-1.5 rounded-lg shadow-xs min-w-0">
            <div className="min-w-0">
              <p className="text-[10px] uppercase font-semibold text-[var(--color-text-tertiary)] tracking-wider truncate">
                Capital Financing
              </p>
              <p
                className="font-mono font-bold text-[var(--color-text-primary)] truncate"
                title={formatRM(totalPembiayaan)}
              >
                {formatRM(totalPembiayaan)}
              </p>
            </div>
            <div className="h-6 w-px bg-[var(--color-border)] shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] uppercase font-semibold text-[var(--color-text-tertiary)] tracking-wider truncate">
                Total Arrears
              </p>
              <p
                className={`font-mono font-bold truncate ${totalTunggakan > 0 ? 'text-[var(--color-danger)]' : 'text-[var(--color-text-primary)]'}`}
                title={formatRM(totalTunggakan)}
              >
                {formatRM(totalTunggakan)}
              </p>
            </div>
          </div>

          {canAdd && (
            <Link
              href="/dashboard/fasiliti/tambah?kategori=jv_syarikat"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--color-brand)] text-white text-xs font-semibold hover:bg-[var(--color-brand-hover)] transition-colors shadow-xs whitespace-nowrap"
            >
              <Plus size={14} />+ Add Record (JV 1)
            </Link>
          )}
        </div>
      </div>

      {/* Main Interactive Table Component */}
      <JV1Table rows={rows} />
    </div>
  )
}
