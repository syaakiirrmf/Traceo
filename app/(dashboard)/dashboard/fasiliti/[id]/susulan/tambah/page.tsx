import { createClient } from '@/lib/supabase/server'
import { assertPageAccess } from '@/lib/auth/access-control'
import type { UserRole } from '@/types'
import { redirect } from 'next/navigation'
import { tambahSusulan } from '@/lib/actions/susulan'
import { getSessionUser } from '@/lib/auth/get-user'
import { BackButton } from '@/components/ui/back-button'
import { LampiranInput } from '@/components/susulan/LampiranInput'
import { ActionForm } from '@/components/forms/ActionForm'
import { SubmitButton } from '@/components/ui/SubmitButton'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Add Follow-up' }

export default async function TambahSusulanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const session = await getSessionUser()
  if (!session) redirect('/login')
  const userProfile = session.userProfile
  await assertPageAccess(userProfile.id, userProfile.peranan as UserRole, '/dashboard/fasiliti')

  const { data: fasiliti } = await supabase
    .from('fasiliti')
    .select('kod_rujukan, nama_peminjam')
    .eq('id', id)
    .single()

  if (!fasiliti) redirect('/dashboard/fasiliti')

  // Pegawai hanya boleh tambah susulan untuk fasiliti assigned (selaras dengan
  // detail page) — elak RLS tolak senyap di peringkat RPC.
  if (userProfile.peranan === 'pegawai_susulan') {
    const { data: assignment } = await supabase
      .from('fasiliti_pegawai')
      .select('fasiliti_id')
      .eq('fasiliti_id', id)
      .eq('user_id', userProfile.id)
      .maybeSingle()
    if (!assignment) redirect('/dashboard/fasiliti?denied=1')
  }

  const today = new Date().toISOString().split('T')[0]

  const action = tambahSusulan.bind(null, id)

  return (
    <div className="max-w-xl">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <BackButton
          fallbackHref={`/dashboard/fasiliti/${id}`}
          ariaLabel="Back to facility"
          className="w-8 h-8 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] flex items-center justify-center text-[var(--color-text-tertiary)] hover:bg-[var(--color-surface-raised)] transition-colors cursor-pointer"
        />
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--color-text-primary)]">
            Add Follow-up
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)] mt-0.5">
            <span className="font-mono text-[var(--color-brand)]">{fasiliti.kod_rujukan}</span>
            {' · '}
            {fasiliti.nama_peminjam}
          </p>
        </div>
      </div>

      <ActionForm action={action} className="space-y-5">
        <div className="bg-[var(--color-surface)] rounded-[var(--radius-lg)] border border-[var(--color-border)] p-5 shadow-[var(--shadow-sm)] space-y-4">
          {/* Tarikh */}
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-[var(--color-text-primary)]">
              Follow-up Date <span className="text-[var(--color-danger)]">*</span>
            </label>
            <input
              type="date"
              name="tarikh_susulan"
              required
              defaultValue={today}
              max={today}
              className="w-full h-10 px-3.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-brand)] focus:ring-2 focus:ring-[var(--color-brand)]/15 transition-colors"
            />
            <p className="text-xs text-[var(--color-text-tertiary)]">
              Date the event occurred (not entry date)
            </p>
          </div>

          {/* Catatan */}
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-[var(--color-text-primary)]">
              Notes / Description <span className="text-[var(--color-danger)]">*</span>
            </label>
            <textarea
              name="catatan"
              required
              rows={6}
              placeholder="Full description of the follow-up, discussions, decisions, or actions taken..."
              className="w-full px-3.5 py-2.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-tertiary)] focus:outline-none focus:border-[var(--color-brand)] focus:ring-2 focus:ring-[var(--color-brand)]/15 transition-colors resize-none"
            />
          </div>
        </div>

        {/* Lampiran */}
        <div className="bg-[var(--color-surface)] rounded-[var(--radius-lg)] border border-[var(--color-border)] p-5 shadow-[var(--shadow-sm)] space-y-3">
          <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">
            Attachments{' '}
            <span className="text-xs font-normal text-[var(--color-text-tertiary)]">
              (optional)
            </span>
          </h2>

          <LampiranInput />
        </div>

        {/* Actions */}
        <div className="flex items-center gap-3">
          <SubmitButton>Save follow-up</SubmitButton>
          <BackButton
            fallbackHref={`/dashboard/fasiliti/${id}`}
            ariaLabel="Cancel"
            className="px-5 py-2.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-raised)] transition-colors cursor-pointer"
          >
            Cancel
          </BackButton>
        </div>
      </ActionForm>
    </div>
  )
}
