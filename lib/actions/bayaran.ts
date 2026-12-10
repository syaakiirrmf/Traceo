'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { isAllowed } from '@/lib/auth/authorize'
import { rateLimitAction } from '@/lib/ratelimit'
import { bayaranSchema, fd, parseOrThrow } from '@/lib/validation'
import { invalidateDashboardMetricsCache } from '@/lib/dashboard/metrics'
import { tulisAudit } from '@/lib/audit'
import { buildPerubahan } from '@/lib/audit-describe'

async function getCurrentUser() {
  const supabase = await createClient()
  const { data: claimsData } = await supabase.auth.getClaims()
  const authUserId = claimsData?.claims?.sub
  if (!authUserId) throw new Error('Not logged in')

  const { data: userProfile } = await supabase
    .from('users')
    .select('id, peranan, status')
    .eq('auth_id', authUserId)
    .single()

  if (!userProfile) throw new Error('User not found')
  if (userProfile.status === 'tidak_aktif') {
    await supabase.auth.signOut()
    throw new Error('Account is disabled.')
  }
  return { supabase, userProfile }
}

// Pegawai hanya boleh rekod/betulkan bayaran bagi fasiliti yang ditugaskan
// kepadanya. RLS (migration 038) turut menguatkuasakan ini di DB.
async function assertPegawaiAssigned(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userProfile: { id: string; peranan: string },
  fasilitiId: string
) {
  if (userProfile.peranan !== 'pegawai_susulan') return
  const { data } = await supabase
    .from('fasiliti_pegawai')
    .select('fasiliti_id')
    .eq('fasiliti_id', fasilitiId)
    .eq('user_id', userProfile.id)
    .maybeSingle()
  if (!data) throw new Error('You are not assigned to this facility.')
}

// ─── Tambah Bayaran ──────────────────────────────────────────────────────────

export async function tambahBayaran(fasilitiId: string, formData: FormData) {
  const { supabase, userProfile } = await getCurrentUser()

  if (!(await isAllowed(userProfile, 'tambah_bayaran'))) {
    throw new Error('Access denied')
  }

  const rl = await rateLimitAction('bayaran_tambah', 20, 60, userProfile.id)
  if (!rl.ok) {
    throw new Error(`Too many requests. Please wait ${rl.retryAfterSeconds}s before trying again.`)
  }

  await assertPegawaiAssigned(supabase, userProfile, fasilitiId)

  const bayaran = parseOrThrow(bayaranSchema, {
    tarikh_bayar: fd(formData, 'tarikh_bayar'),
    jumlah: fd(formData, 'jumlah'),
    jenis: fd(formData, 'jenis'),
    kaedah_bayaran: fd(formData, 'kaedah_bayaran'),
    kaedah_bayaran_lain: fd(formData, 'kaedah_bayaran_lain') || null,
    catatan: fd(formData, 'catatan') || null,
  })

  const { error } = await supabase.from('bayaran').insert({
    id: crypto.randomUUID(),
    fasiliti_id: fasilitiId,
    tarikh_bayar: bayaran.tarikh_bayar,
    jumlah: bayaran.jumlah,
    jenis: bayaran.jenis,
    kaedah_bayaran: bayaran.kaedah_bayaran,
    kaedah_bayaran_lain:
      bayaran.kaedah_bayaran === 'lain' ? bayaran.kaedah_bayaran_lain : null,
    catatan: bayaran.catatan,
    dicatat_oleh: userProfile.id,
  })
  if (error) throw new Error(error.message)

  // Audit peringkat-app (bayaran ditulis terus — tiada RPC audit).
  try {
    const { data: f } = await supabase
      .from('fasiliti')
      .select('kod_rujukan, nama_peminjam')
      .eq('id', fasilitiId)
      .single()
    await tulisAudit(supabase, 'tambah_bayaran', 'fasiliti', fasilitiId, {
      kod_rujukan: f?.kod_rujukan ?? null,
      nama_peminjam: f?.nama_peminjam ?? null,
      jumlah: bayaran.jumlah,
      jenis: bayaran.jenis,
      kaedah_bayaran: bayaran.kaedah_bayaran,
      kaedah_bayaran_lain:
        bayaran.kaedah_bayaran === 'lain' ? bayaran.kaedah_bayaran_lain : null,
      tarikh_bayar: bayaran.tarikh_bayar,
    })
  } catch {
    /* best-effort */
  }

  await invalidateDashboardMetricsCache()
  revalidatePath('/dashboard', 'layout')
}

// ─── Kemaskini Bayaran ───────────────────────────────────────────────────────

export async function kemaskiniBayaran(bayaranId: string, fasilitiId: string, formData: FormData) {
  const { supabase, userProfile } = await getCurrentUser()

  if (!(await isAllowed(userProfile, 'edit_bayaran'))) {
    throw new Error('Access denied')
  }

  const rl = await rateLimitAction('bayaran_edit', 20, 60, userProfile.id)
  if (!rl.ok) {
    throw new Error(`Too many requests. Please wait ${rl.retryAfterSeconds}s before trying again.`)
  }

  const bayaran = parseOrThrow(bayaranSchema, {
    tarikh_bayar: fd(formData, 'tarikh_bayar'),
    jumlah: fd(formData, 'jumlah'),
    jenis: fd(formData, 'jenis'),
    kaedah_bayaran: fd(formData, 'kaedah_bayaran'),
    kaedah_bayaran_lain: fd(formData, 'kaedah_bayaran_lain') || null,
    catatan: fd(formData, 'catatan') || null,
  })

  const { data: lama, error: ralatLama } = await supabase
    .from('bayaran')
    .select(
      'tarikh_bayar, jumlah, jenis, kaedah_bayaran, kaedah_bayaran_lain, catatan, dicatat_oleh'
    )
    .eq('id', bayaranId)
    .eq('fasiliti_id', fasilitiId)
    .single()
  if (ralatLama || !lama) throw new Error('Payment record not found')

  // Pegawai hanya boleh betulkan rekod yang dia sendiri key in.
  if (userProfile.peranan === 'pegawai_susulan' && lama.dicatat_oleh !== userProfile.id) {
    throw new Error('You can only edit payments you recorded.')
  }
  await assertPegawaiAssigned(supabase, userProfile, fasilitiId)

  const { error } = await supabase
    .from('bayaran')
    .update({
      tarikh_bayar: bayaran.tarikh_bayar,
      jumlah: bayaran.jumlah,
      jenis: bayaran.jenis,
      kaedah_bayaran: bayaran.kaedah_bayaran,
      kaedah_bayaran_lain:
        bayaran.kaedah_bayaran === 'lain' ? bayaran.kaedah_bayaran_lain : null,
      catatan: bayaran.catatan,
      dikemaskini_pada: new Date().toISOString(),
    })
    .eq('id', bayaranId)
    .eq('fasiliti_id', fasilitiId)
  if (error) throw new Error(error.message)

  try {
    const { data: f } = await supabase
      .from('fasiliti')
      .select('kod_rujukan, nama_peminjam')
      .eq('id', fasilitiId)
      .single()
    await tulisAudit(supabase, 'kemaskini_bayaran', 'fasiliti', fasilitiId, {
      kod_rujukan: f?.kod_rujukan ?? null,
      nama_peminjam: f?.nama_peminjam ?? null,
      perubahan: buildPerubahan(lama, bayaran, [
        'tarikh_bayar',
        'jumlah',
        'jenis',
        'kaedah_bayaran',
        'kaedah_bayaran_lain',
        'catatan',
      ]),
    })
  } catch {
    /* best-effort */
  }

  await invalidateDashboardMetricsCache()
  revalidatePath('/dashboard', 'layout')
}

// ─── Padam Bayaran ───────────────────────────────────────────────────────────

export async function padamBayaran(bayaranId: string, fasilitiId: string) {
  const { supabase, userProfile } = await getCurrentUser()

  if (!(await isAllowed(userProfile, 'padam_bayaran'))) {
    throw new Error('Access denied')
  }

  // Snapshot sebelum padam — ambil jumlah bayaran yang akan dipadam juga.
  let padamButiran: Record<string, unknown> = {}
  try {
    const [{ data: lama }, { data: f }] = await Promise.all([
      supabase
        .from('bayaran')
        .select('tarikh_bayar, jumlah, jenis, kaedah_bayaran, kaedah_bayaran_lain')
        .eq('id', bayaranId)
        .eq('fasiliti_id', fasilitiId)
        .single(),
      supabase
        .from('fasiliti')
        .select('kod_rujukan, nama_peminjam')
        .eq('id', fasilitiId)
        .single(),
    ])
    padamButiran = {
      kod_rujukan: f?.kod_rujukan ?? null,
      nama_peminjam: f?.nama_peminjam ?? null,
      jumlah: lama?.jumlah ?? null,
      jenis: lama?.jenis ?? null,
      kaedah_bayaran: lama?.kaedah_bayaran ?? null,
      kaedah_bayaran_lain: lama?.kaedah_bayaran_lain ?? null,
      tarikh_bayar: lama?.tarikh_bayar ?? null,
    }
  } catch {
    /* abaikan */
  }

  const { error } = await supabase
    .from('bayaran')
    .delete()
    .eq('id', bayaranId)
    .eq('fasiliti_id', fasilitiId)
  if (error) throw new Error(error.message)

  try {
    await tulisAudit(supabase, 'padam_bayaran', 'fasiliti', fasilitiId, padamButiran)
  } catch {
    /* best-effort */
  }

  await invalidateDashboardMetricsCache()
  revalidatePath('/dashboard', 'layout')
}
