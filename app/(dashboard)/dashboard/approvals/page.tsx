import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { assertPageAccess } from '@/lib/auth/access-control'
import {
  SusulanApprovalBadge,
  SusulanApprovalButtons,
} from '@/components/susulan/SusulanApproval'
import { formatDate } from '@/lib/utils'
import type { Metadata } from 'next'
import type { UserRole } from '@/types'

export const metadata: Metadata = { title: 'Pending Approvals' }

interface PendingRow {
  id: string
  tarikh_susulan: string
  catatan: string
  fasiliti_id: string | null
  tanah_id: string | null
  dicatat_oleh: string
  dicipta_pada: string
  status_kelulusan: 'menunggu' | 'diluluskan' | 'ditolak'
  fasiliti: { kod_rujukan: string; nama_peminjam: string } | null
}

export default async function ApprovalsPage() {
  const supabase = await createClient()

  const {
    data: { user: authUser },
  } = await supabase.auth.getUser()
  if (!authUser) redirect('/login')

  const { data: userProfile } = await supabase
    .from('users')
    .select('id, peranan')
    .eq('auth_id', authUser.id)
    .single()
  if (!userProfile) redirect('/login')

  await assertPageAccess(userProfile.id, userProfile.peranan as UserRole, '/dashboard/approvals')

  const { data: rows, error } = await supabase
    .from('susulan')
    .select(
      'id, tarikh_susulan, catatan, fasiliti_id, tanah_id, dicatat_oleh, dicipta_pada, status_kelulusan, fasiliti:fasiliti!susulan_fasiliti_id_fkey(kod_rujukan, nama_peminjam)'
    )
    .eq('status_kelulusan', 'menunggu')
    .order('dicipta_pada', { ascending: false })
    .limit(200)
    .returns<PendingRow[]>()

  // Resolve land-lot + author labels in bulk (avoids fragile FK-hint embeds).
  const tanahIds = [...new Set((rows ?? []).map((r) => r.tanah_id).filter(Boolean))] as string[]
  const authorIds = [...new Set((rows ?? []).map((r) => r.dicatat_oleh).filter(Boolean))] as string[]

  const [{ data: lots }, { data: authors }] = await Promise.all([
    tanahIds.length > 0
      ? supabase.from('tanah_jv').select('id, no_lot, tempat').in('id', tanahIds)
      : Promise.resolve({ data: [] as { id: string; no_lot: string; tempat: string }[] }),
    authorIds.length > 0
      ? supabase.from('users').select('id, nama').in('id', authorIds)
      : Promise.resolve({ data: [] as { id: string; nama: string }[] }),
  ])

  const lotById = new Map((lots ?? []).map((t) => [t.id, t]))
  const authorById = new Map((authors ?? []).map((u) => [u.id, u.nama]))

  const pending = rows ?? []

  return (
    <div className="space-y-5 max-w-[1100px]">
      <div className="border-b border-[var(--color-border)] pb-4">
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-tertiary)]">
          Review Queue
        </span>
        <h1 className="text-lg font-bold tracking-tight text-[var(--color-text-primary)] mt-0.5">
          Pending Approvals
        </h1>
        <p className="text-xs text-[var(--color-text-tertiary)] mt-1">
          {pending.length} follow-up{pending.length === 1 ? '' : 's'} waiting for your decision •
          submitted by officers
        </p>
      </div>

      {error ? (
        <div className="rounded-xl border border-[var(--color-danger)]/30 bg-[var(--color-danger-subtle)] p-4 text-xs text-[var(--color-danger)]">
          Failed to load pending approvals.
        </div>
      ) : pending.length === 0 ? (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-10 text-center">
          <p className="text-sm font-semibold text-[var(--color-text-primary)]">
            All caught up — no pending approvals.
          </p>
          <p className="text-xs text-[var(--color-text-tertiary)] mt-1">
            New officer submissions will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {pending.map((s) => {
            const isTanah = !!s.tanah_id
            const lot = s.tanah_id ? lotById.get(s.tanah_id) : undefined
            const detailHref = isTanah
              ? `/dashboard/tanah-jv/${s.tanah_id}`
              : `/dashboard/fasiliti/${s.fasiliti_id}`
            const refLabel = isTanah
              ? `Lot ${lot?.no_lot ?? '—'}${lot?.tempat ? ` · ${lot.tempat}` : ''}`
              : `${s.fasiliti?.kod_rujukan ?? '—'} · ${s.fasiliti?.nama_peminjam ?? '—'}`
            return (
              <div
                key={s.id}
                className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-sm)]"
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <Link
                      href={detailHref}
                      className="text-sm font-semibold text-[var(--color-brand)] hover:underline"
                    >
                      {refLabel}
                    </Link>
                    <p className="text-[11px] text-[var(--color-text-tertiary)] mt-0.5">
                      {s.tarikh_susulan
                        ? formatDate(s.tarikh_susulan, 'dd MMMM yyyy')
                        : 'No date'}{' '}
                      · by {authorById.get(s.dicatat_oleh) ?? 'Unknown officer'}
                      {s.dicipta_pada ? ` · submitted ${formatDate(s.dicipta_pada, 'dd/MM/yyyy')}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <SusulanApprovalBadge status={s.status_kelulusan} />
                    <SusulanApprovalButtons
                      susulanId={s.id}
                      fasilitiId={s.tanah_id ?? s.fasiliti_id ?? ''}
                      status={s.status_kelulusan}
                      isTanah={isTanah}
                    />
                  </div>
                </div>
                <p className="text-sm text-[var(--color-text-primary)] whitespace-pre-wrap leading-relaxed mt-2">
                  {s.catatan}
                </p>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
