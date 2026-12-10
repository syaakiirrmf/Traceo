import { safeLampiranHref } from '@/lib/storage/limits'
import { assertPageAccess } from '@/lib/auth/access-control'
import type { UserRole } from '@/types'
import { createClient } from '@/lib/supabase/server'
import { redirect, notFound } from 'next/navigation'
import { BackButton } from '@/components/ui/back-button'
import { Download, FileText } from 'lucide-react'
import { formatCurrency, formatDate } from '@/lib/utils'
import { hasPermission } from '@/lib/auth/permissions'
import { getSessionUser } from '@/lib/auth/get-user'
import type { Lampiran } from '@/types'
import type { Metadata } from 'next'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const supabase = await createClient()
  const { data } = await supabase
    .from('fasiliti')
    .select('kod_rujukan, nama_peminjam')
    .eq('id', id)
    .single()
  return { title: data ? `Chronology ${data.kod_rujukan}` : 'Chronology' }
}

const STATUS_LABELS: Record<string, string> = {
  aktif: 'Active',
  tertunggak: 'Overdue',
  tindakan_guaman: 'Legal Action',
  selesai: 'Completed',
}
const KATEGORI_LABELS: Record<string, string> = {
  jv_syarikat: 'Corporate JV',
  jv_tanah: 'Land JV',
  pinjaman_individu: 'Individual Loan',
}

export default async function KronologiPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const session = await getSessionUser()
  if (!session) redirect('/login')
  const userProfile = session.userProfile
  await assertPageAccess(userProfile.id, userProfile.peranan as UserRole, '/dashboard/fasiliti')

  if (!hasPermission(userProfile.peranan, 'jana_kronologi')) {
    redirect(`/dashboard/fasiliti/${id}`)
  }

  const [{ data: fasiliti }, { data: susulan, count: susulanTotal }] = await Promise.all([
    supabase.from('fasiliti').select('*').eq('id', id).single(),
    supabase
      .from('susulan')
      .select('*, dicatat_oleh_user:users!susulan_dicatat_oleh_fkey(nama), lampiran(*)', {
        count: 'exact',
      })
      .eq('fasiliti_id', id)
      .neq('status_kelulusan', 'ditolak')
      .order('tarikh_susulan', { ascending: true })
      .limit(200),
  ])

  if (!fasiliti) notFound()

  return (
    <div className="max-w-3xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-4 mb-6">
        <BackButton
          fallbackHref={`/dashboard/fasiliti/${id}`}
          ariaLabel="Back to facility"
          className="mt-1 w-8 h-8 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] flex items-center justify-center text-[var(--color-text-tertiary)] hover:bg-[var(--color-surface-raised)] transition-colors flex-shrink-0 cursor-pointer"
        />
        <div className="flex-1">
          <h1 className="text-xl font-semibold tracking-tight text-[var(--color-text-primary)]">
            Chronology Preview
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)] mt-0.5">
            <span className="font-mono text-[var(--color-brand)]">{fasiliti.kod_rujukan}</span>
            {' · '}
            {fasiliti.nama_peminjam}
          </p>
        </div>
        {/* Export buttons */}
        <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
          <a
            href={`/api/fasiliti/${id}/kronologi-pdf`}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-sm font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-raised)] transition-colors"
          >
            <FileText size={14} />
            PDF
          </a>
          <a
            href={`/api/fasiliti/${id}/kronologi`}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-[var(--radius-md)] bg-[var(--color-brand)] text-white text-sm font-medium hover:bg-[var(--color-brand-hover)] transition-colors shadow-[var(--shadow-sm)]"
          >
            <Download size={14} />
            Export Word
          </a>
        </div>
      </div>

      {/* Preview document */}
      <div className="bg-white border border-[var(--color-border)] rounded-[var(--radius-lg)] shadow-[var(--shadow-md)] overflow-hidden">
        {/* Document header */}
        <div className="px-4 sm:px-8 py-6 sm:pb-6 text-center border-b border-[var(--color-border)]">
          <p className="text-xs text-[var(--color-text-tertiary)] uppercase tracking-widest mb-2">
            STRICTLY CONFIDENTIAL
          </p>
          <h2 className="text-xl font-bold text-[var(--color-text-primary)] tracking-tight">
            FOLLOW-UP CHRONOLOGY
          </h2>
          <p className="text-base font-medium text-[var(--color-text-secondary)] mt-1">
            {fasiliti.kod_rujukan} — {fasiliti.nama_peminjam}
          </p>
        </div>

        {/* Info table */}
        <div className="px-4 sm:px-8 py-6 border-b border-[var(--color-border)] overflow-x-auto">
          <table className="w-full text-sm min-w-[300px]">
            <tbody className="divide-y divide-[var(--color-border)]">
              {[
                ['Capital Funder', fasiliti.pembiaya_modal],
                ['Category', KATEGORI_LABELS[fasiliti.kategori] ?? fasiliti.kategori],
                ['Status', STATUS_LABELS[fasiliti.status_fasiliti] ?? fasiliti.status_fasiliti],
                ['Financing Amount', formatCurrency(fasiliti.jumlah_pembiayaan)],
                ['Current Arrears', formatCurrency(fasiliti.jumlah_tunggakan_semasa)],
                ['Start Date', formatDate(fasiliti.tarikh_mula)],
                ...(fasiliti.tarikh_tamat ? [['End Date', formatDate(fasiliti.tarikh_tamat)]] : []),
                ...(fasiliti.ringkasan_cagaran ? [['Collateral', fasiliti.ringkasan_cagaran]] : []),
              ].map(([label, value]) => (
                <tr key={label}>
                  <td className="py-2 pr-4 font-medium text-[var(--color-text-secondary)] w-[40%]">
                    {label}
                  </td>
                  <td className="py-2 text-[var(--color-text-primary)] break-words min-w-0">
                    {value}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Susulan entries */}
        <div className="px-4 sm:px-8 py-6">
          <h3 className="text-sm font-semibold text-[var(--color-text-primary)] uppercase tracking-wider mb-5">
            Follow-up Chronology ({susulan?.length ?? 0}
            {(susulanTotal ?? 0) > (susulan?.length ?? 0) ? ` of ${susulanTotal}` : ''} records)
          </h3>

          {!susulan || susulan.length === 0 ? (
            <p className="text-sm text-[var(--color-text-tertiary)] italic">
              No follow-up records.
            </p>
          ) : (
            <div className="space-y-5">
              {susulan.map((s, i) => (
                <div key={s.id} className="flex gap-4">
                  <div className="flex-shrink-0 w-6 h-6 rounded-full bg-[var(--color-brand-subtle)] flex items-center justify-center mt-0.5">
                    <span className="text-[10px] font-bold text-[var(--color-brand)]">{i + 1}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[var(--color-brand)] mb-1">
                      {formatDate(s.tarikh_susulan, 'dd MMMM yyyy')}
                    </p>
                    <p className="text-sm text-[var(--color-text-primary)] leading-relaxed whitespace-pre-wrap">
                      {s.catatan}
                    </p>
                    <p className="text-xs text-[var(--color-text-tertiary)] mt-1.5 italic">
                      Recorded by: {s.dicatat_oleh_user?.nama ?? '—'}
                    </p>
                    {s.lampiran && s.lampiran.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {s.lampiran.map((l: Lampiran) => (
                          <a
                            key={l.id}
                            href={safeLampiranHref(l.url_fail)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-[var(--color-brand)] bg-[var(--color-brand-subtle)] px-2 py-0.5 rounded-full hover:underline"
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

        {/* Footer */}
        <div className="px-4 sm:px-8 py-4 bg-[var(--color-surface-raised)] border-t border-[var(--color-border)] text-right">
          <p className="text-xs text-[var(--color-text-tertiary)]">
            Generated on: {formatDate(new Date())}
          </p>
        </div>
      </div>
    </div>
  )
}
