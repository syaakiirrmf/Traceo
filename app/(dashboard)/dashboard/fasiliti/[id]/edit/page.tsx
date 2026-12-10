import { createClient } from '@/lib/supabase/server'
import { assertPageAccess } from '@/lib/auth/access-control'
import type { UserRole } from '@/types'
import { redirect, notFound } from 'next/navigation'
import { hasPermission } from '@/lib/auth/permissions'
import { getSessionUser } from '@/lib/auth/get-user'
import { EditFasilitiForm } from './EditFasilitiForm'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Edit Facility' }

export default async function EditFasilitiPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const session = await getSessionUser()
  if (!session) redirect('/login')
  const userProfile = session.userProfile
  await assertPageAccess(userProfile.id, userProfile.peranan as UserRole, '/dashboard/fasiliti')

  if (!hasPermission(userProfile.peranan, 'edit_fasiliti')) {
    redirect('/dashboard/fasiliti')
  }

  const { data: fasiliti } = await supabase.from('fasiliti').select('*').eq('id', id).single()

  if (!fasiliti) notFound()

  // Tajuk + butang Save/Cancel disediakan oleh sticky bar dalam borang
  // (EditFasilitiForm) — tiada header pendua di sini.
  // Seksyen waiver hanya boleh diubah superadmin/admin/pengurus (selaras RPC + action).
  const canSetWaiver =
    userProfile.peranan === 'superadmin' ||
    userProfile.peranan === 'admin' ||
    userProfile.peranan === 'pengurus'
  return (
    <div className="max-w-3xl">
      <EditFasilitiForm fasilitiId={id} fasiliti={fasiliti} canSetWaiver={canSetWaiver} />
    </div>
  )
}
