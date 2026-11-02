'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { hasPermission } from '@/lib/auth/permissions'
import { rateLimitAction } from '@/lib/ratelimit'
import { tanahSchema, fd, parseOrThrow } from '@/lib/validation'
import { buildPerubahan, TANAH_DIFF_FIELDS } from '@/lib/audit-describe'
import { invalidateDashboardMetricsCache } from '@/lib/dashboard/metrics'

async function getCurrentUser() {
  const supabase = await createClient()
  const { data: claimsData } = await supabase.auth.getClaims()
  const authUserId = claimsData?.claims?.sub
  if (!authUserId) throw new Error('Not authenticated')

  const { data: userProfile } = await supabase
    .from('users')
    .select('id, peranan, status')
    .eq('auth_id', authUserId)
    .single()

  if (!userProfile) throw new Error('User profile not found')
  if (userProfile.status === 'tidak_aktif') {
    await supabase.auth.signOut()
    throw new Error('Account is disabled.')
  }
  return { supabase, userProfile }
}

// ─── Tambah Tanah JV ─────────────────────────────────────────────────────────

export async function tambahTanahJV(formData: FormData) {
  const { supabase, userProfile } = await getCurrentUser()

  if (!hasPermission(userProfile.peranan, 'tambah_fasiliti')) {
    throw new Error('Access denied')
  }

  const rl = await rateLimitAction('tanah_tambah', 20, 60, userProfile.id)
  if (!rl.ok) {
    throw new Error(
      `Too many requests. Please wait ${rl.retryAfterSeconds}s before trying again.`
    )
  }

  const payload = parseOrThrow(tanahSchema, {
    negeri: fd(formData, 'negeri'),
    daerah: fd(formData, 'daerah'),
    bandar_mukim: fd(formData, 'bandar_mukim'),
    tempat: fd(formData, 'tempat'),
    no_lot: fd(formData, 'no_lot'),
    tarikh_daftar: fd(formData, 'tarikh_daftar'),
    no_hak_milik: fd(formData, 'no_hak_milik'),
    luas_meter_persegi: fd(formData, 'luas_meter_persegi'),
    anggaran_nilaian: fd(formData, 'anggaran_nilaian'),
    catatan: fd(formData, 'catatan'),
  })

  const { data: id, error } = await supabase.rpc('traceo_tambah_tanah_jv', {
    p_payload: payload,
    // no_lot digabung oleh RPC; tambah identiti + nilaian untuk paparan audit.
    p_butiran: {
      no_lot: payload.no_lot,
      tempat: payload.tempat,
      daerah: payload.daerah,
      negeri: payload.negeri,
      anggaran_nilaian: payload.anggaran_nilaian,
    },
  })

  if (error) throw new Error(`Failed to save: ${error.message}`)

  await invalidateDashboardMetricsCache()
  revalidatePath('/dashboard/tanah-jv')
  redirect(`/dashboard/tanah-jv/${id}`)
}

// ─── Edit Tanah JV ───────────────────────────────────────────────────────────

export async function editTanahJV(tanahId: string, formData: FormData) {
  const { supabase, userProfile } = await getCurrentUser()

  if (!hasPermission(userProfile.peranan, 'edit_fasiliti')) {
    throw new Error('Access denied')
  }

  const rl = await rateLimitAction('tanah_edit', 20, 60, userProfile.id)
  if (!rl.ok) {
    throw new Error(
      `Too many requests. Please wait ${rl.retryAfterSeconds}s before trying again.`
    )
  }

  const payload = parseOrThrow(tanahSchema, {
    negeri: fd(formData, 'negeri'),
    daerah: fd(formData, 'daerah'),
    bandar_mukim: fd(formData, 'bandar_mukim'),
    tempat: fd(formData, 'tempat'),
    no_lot: fd(formData, 'no_lot'),
    tarikh_daftar: fd(formData, 'tarikh_daftar'),
    no_hak_milik: fd(formData, 'no_hak_milik'),
    luas_meter_persegi: fd(formData, 'luas_meter_persegi'),
    anggaran_nilaian: fd(formData, 'anggaran_nilaian'),
    catatan: fd(formData, 'catatan'),
  })

  // Snapshot sebelum tulis untuk diff audit.
  let sebelum: Record<string, unknown> = {}
  try {
    const { data: semasa } = await supabase
      .from('tanah_jv')
      .select(
        'no_lot, tempat, daerah, negeri, bandar_mukim, tarikh_daftar, no_hak_milik, luas_meter_persegi, anggaran_nilaian, catatan'
      )
      .eq('id', tanahId)
      .single()
    if (semasa) sebelum = semasa as Record<string, unknown>
  } catch {
    /* abaikan */
  }

  const { error } = await supabase.rpc('traceo_edit_tanah_jv', {
    p_id: tanahId,
    p_payload: payload,
    p_butiran: {
      no_lot: (sebelum.no_lot as string) ?? payload.no_lot,
      tempat: (sebelum.tempat as string) ?? payload.tempat,
      perubahan: buildPerubahan(
        sebelum,
        payload as unknown as Record<string, unknown>,
        TANAH_DIFF_FIELDS
      ),
    },
  })

  if (error) throw new Error(`Failed to update: ${error.message}`)

  await invalidateDashboardMetricsCache()
  revalidatePath(`/dashboard/tanah-jv/${tanahId}`)
  revalidatePath('/dashboard/tanah-jv')
  redirect(`/dashboard/tanah-jv/${tanahId}`)
}

// ─── Padam Tanah JV ──────────────────────────────────────────────────────────

export async function padamTanahJV(tanahId: string) {
  const { supabase, userProfile } = await getCurrentUser()

  if (!hasPermission(userProfile.peranan, 'padam_fasiliti')) {
    throw new Error('Access denied')
  }

  const rl = await rateLimitAction('tanah_padam', 20, 60, userProfile.id)
  if (!rl.ok) {
    throw new Error(
      `Too many requests. Please wait ${rl.retryAfterSeconds}s before trying again.`
    )
  }

  // Snapshot identiti sebelum padam.
  let padamButiran: Record<string, unknown> = {}
  try {
    const { data: target } = await supabase
      .from('tanah_jv')
      .select('no_lot, tempat, daerah, negeri, anggaran_nilaian')
      .eq('id', tanahId)
      .single()
    if (target) {
      padamButiran = {
        no_lot: target.no_lot,
        tempat: target.tempat,
        daerah: target.daerah,
        negeri: target.negeri,
        anggaran_nilaian: Number(target.anggaran_nilaian) || 0,
      }
    }
  } catch {
    /* abaikan */
  }

  const { error } = await supabase.rpc('traceo_padam_tanah_jv', {
    p_id: tanahId,
    p_butiran: padamButiran,
  })
  if (error) throw new Error(`Failed to delete: ${error.message}`)

  await invalidateDashboardMetricsCache()
  revalidatePath('/dashboard/tanah-jv')
  redirect('/dashboard/tanah-jv')
}
