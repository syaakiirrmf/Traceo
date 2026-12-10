'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { rateLimitAction } from '@/lib/ratelimit'
import { tulisAudit } from '@/lib/audit'
import { assertPasswordAcceptable } from '@/lib/auth/password'

export async function kemaskiniProfil(formData: FormData) {
  const supabase = await createClient()
  const { data: claimsData } = await supabase.auth.getClaims()
  const authUserId = claimsData?.claims?.sub
  if (!authUserId) throw new Error('Not logged in')

  const { data: statusRow } = await supabase
    .from('users')
    .select('status')
    .eq('auth_id', authUserId)
    .maybeSingle()
  if (statusRow?.status === 'tidak_aktif') {
    await supabase.auth.signOut()
    throw new Error('Account is disabled.')
  }

  const rl = await rateLimitAction('profil_kemaskini', 10, 60, authUserId)
  if (!rl.ok) {
    throw new Error(
      `Too many requests. Please wait ${rl.retryAfterSeconds}s before trying again.`
    )
  }

  const nama = formData.get('nama') as string
  const clean = nama?.trim() ?? ''
  if (clean.length < 3) throw new Error('Name must be at least 3 characters')
  if (clean.length > 200) throw new Error('Name is too long')

  // Snapshot sebelum kemaskini untuk rekod diff audit
  const { data: userLama } = await supabase
    .from('users')
    .select('id, nama, emel')
    .eq('auth_id', authUserId)
    .maybeSingle()

  // Route through SECURITY DEFINER function scoped to auth.uid().
  // The plain users table only allows admin updates via RLS, so this
  // dedicated function lets a user update their own profile safely.
  const { error } = await supabase.rpc('traceo_kemaskini_profil', {
    p_nama: clean,
  })

  if (error) throw new Error(`Failed to update profile: ${error.message}`)

  // Audit peringkat-app (nama baharu dan diff direkod untuk semakan admin).
  try {
    if (userLama) {
      const perubahan =
        userLama.nama !== clean
          ? { nama: { dari: userLama.nama, ke: clean } }
          : {}
      await tulisAudit(supabase, 'kemaskini_profil', 'user', userLama.id, {
        nama: clean,
        emel: userLama.emel ?? null,
        perubahan,
      })
    }
  } catch {
    /* best-effort */
  }

  revalidatePath('/dashboard/profil')
  redirect('/dashboard/profil?success=profil')
}

export async function tukarKataLaluan(formData: FormData) {
  const supabase = await createClient()
  const { data: claimsData } = await supabase.auth.getClaims()
  const authUserId = claimsData?.claims?.sub
  if (!authUserId) throw new Error('Not logged in')

  const { data: statusRow } = await supabase
    .from('users')
    .select('emel, status')
    .eq('auth_id', authUserId)
    .maybeSingle()
  if (statusRow?.status === 'tidak_aktif') {
    await supabase.auth.signOut()
    throw new Error('Account is disabled.')
  }

  const rl = await rateLimitAction('profil_kata_laluan', 5, 60, authUserId)
  if (!rl.ok) {
    throw new Error(
      `Too many requests. Please wait ${rl.retryAfterSeconds}s before trying again.`
    )
  }

  const kataLalauan = formData.get('kata_laluan') as string
  const sahkan = formData.get('sahkan_kata_laluan') as string
  const kataLaluanSemasa = (formData.get('kata_laluan_semasa') as string) || ''

  if (!kataLaluanSemasa) {
    throw new Error('Current password is required')
  }

  if (!kataLalauan) {
    throw new Error('Password is required')
  }
  if (kataLalauan !== sahkan) {
    throw new Error('Passwords do not match')
  }
  if (kataLalauan === kataLaluanSemasa) {
    throw new Error('New password must be different from the current password')
  }
  await assertPasswordAcceptable(kataLalauan)

  // Sahkan kata laluan semasa sebelum benarkan tukar (halang takeover sesi).
  if (statusRow?.emel) {
    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email: statusRow.emel,
      password: kataLaluanSemasa,
    })
    if (verifyError) throw new Error('Current password is incorrect')
  }

  const adminClient = createAdminClient()
  const { error } = await adminClient.auth.admin.updateUserById(authUserId, {
    password: kataLalauan,
  })

  if (error) throw new Error(`Failed to change password: ${error.message}`)

  // Audit tukar kata laluan (best-effort)
  try {
    const { data: me } = await supabase
      .from('users')
      .select('id, emel')
      .eq('auth_id', authUserId)
      .maybeSingle()
    if (me) {
      await tulisAudit(supabase, 'tukar_kata_laluan', 'user', me.id, {
        emel: me.emel ?? null,
      })
    }
  } catch {
    /* best-effort */
  }

  redirect('/dashboard/profil?success=kata_laluan')
}
