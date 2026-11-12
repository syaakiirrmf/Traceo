'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { hasPermission } from '@/lib/auth/permissions'
import { rateLimitAction } from '@/lib/ratelimit'
import { perbelanjaanSchema, fd, parseOrThrow } from '@/lib/validation'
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

// ─── Tambah Perbelanjaan ─────────────────────────────────────────────────────

export async function tambahPerbelanjaan(fasilitiId: string, formData: FormData) {
  const { supabase, userProfile } = await getCurrentUser()

  if (!hasPermission(userProfile.peranan, 'tambah_perbelanjaan')) {
    throw new Error('Access denied')
  }

  const rl = await rateLimitAction('perbelanjaan_tambah', 20, 60, userProfile.id)
  if (!rl.ok) {
    throw new Error(`Too many requests. Please wait ${rl.retryAfterSeconds}s before trying again.`)
  }

  const belanja = parseOrThrow(perbelanjaanSchema, {
    tarikh: fd(formData, 'tarikh'),
    perkara: fd(formData, 'perkara'),
    jumlah_keluar: fd(formData, 'jumlah_keluar'),
    jumlah_bayar: fd(formData, 'jumlah_bayar') ?? '',
    catatan: fd(formData, 'catatan') || null,
  })

  const { error } = await supabase.from('perbelanjaan').insert({
    id: crypto.randomUUID(),
    fasiliti_id: fasilitiId,
    tarikh: belanja.tarikh,
    perkara: belanja.perkara,
    jumlah_keluar: belanja.jumlah_keluar,
    jumlah_bayar: belanja.jumlah_bayar,
    catatan: belanja.catatan,
    dicatat_oleh: userProfile.id,
  })
  if (error) throw new Error(error.message)

  // Audit peringkat-app (tiada RPC audit untuk belanja).
  try {
    const { data: f } = await supabase
      .from('fasiliti')
      .select('kod_rujukan, nama_peminjam')
      .eq('id', fasilitiId)
      .single()
    await tulisAudit(supabase, 'tambah_perbelanjaan', 'fasiliti', fasilitiId, {
      kod_rujukan: f?.kod_rujukan ?? null,
      nama_peminjam: f?.nama_peminjam ?? null,
      perkara: belanja.perkara,
      jumlah_keluar: belanja.jumlah_keluar,
      jumlah_bayar: belanja.jumlah_bayar,
      tarikh: belanja.tarikh,
    })
  } catch {
    /* best-effort */
  }

  revalidatePath('/dashboard', 'layout')
}

// ─── Kemaskini Perbelanjaan ──────────────────────────────────────────────────

export async function kemaskiniPerbelanjaan(
  perbelanjaanId: string,
  fasilitiId: string,
  formData: FormData
) {
  const { supabase, userProfile } = await getCurrentUser()

  if (!hasPermission(userProfile.peranan, 'edit_perbelanjaan')) {
    throw new Error('Access denied')
  }

  const rl = await rateLimitAction('perbelanjaan_edit', 20, 60, userProfile.id)
  if (!rl.ok) {
    throw new Error(`Too many requests. Please wait ${rl.retryAfterSeconds}s before trying again.`)
  }

  const belanja = parseOrThrow(perbelanjaanSchema, {
    tarikh: fd(formData, 'tarikh'),
    perkara: fd(formData, 'perkara'),
    jumlah_keluar: fd(formData, 'jumlah_keluar'),
    jumlah_bayar: fd(formData, 'jumlah_bayar') ?? '',
    catatan: fd(formData, 'catatan') || null,
  })

  const { data: lama, error: ralatLama } = await supabase
    .from('perbelanjaan')
    .select('tarikh, perkara, jumlah_keluar, jumlah_bayar, catatan, dicatat_oleh')
    .eq('id', perbelanjaanId)
    .eq('fasiliti_id', fasilitiId)
    .single()
  if (ralatLama || !lama) throw new Error('Expense record not found')

  // Pegawai hanya boleh betulkan rekod yang dia sendiri key in.
  if (userProfile.peranan === 'pegawai_susulan' && lama.dicatat_oleh !== userProfile.id) {
    throw new Error('You can only edit expenses you recorded.')
  }

  const { error } = await supabase
    .from('perbelanjaan')
    .update({
      tarikh: belanja.tarikh,
      perkara: belanja.perkara,
      jumlah_keluar: belanja.jumlah_keluar,
      jumlah_bayar: belanja.jumlah_bayar,
      catatan: belanja.catatan,
      dikemaskini_pada: new Date().toISOString(),
    })
    .eq('id', perbelanjaanId)
    .eq('fasiliti_id', fasilitiId)
  if (error) throw new Error(error.message)

  try {
    const { data: f } = await supabase
      .from('fasiliti')
      .select('kod_rujukan, nama_peminjam')
      .eq('id', fasilitiId)
      .single()
    await tulisAudit(supabase, 'kemaskini_perbelanjaan', 'fasiliti', fasilitiId, {
      kod_rujukan: f?.kod_rujukan ?? null,
      nama_peminjam: f?.nama_peminjam ?? null,
      perubahan: buildPerubahan(lama, belanja, [
        'tarikh',
        'perkara',
        'jumlah_keluar',
        'jumlah_bayar',
        'catatan',
      ]),
    })
  } catch {
    /* best-effort */
  }

  revalidatePath('/dashboard', 'layout')
}

// ─── Padam Perbelanjaan ──────────────────────────────────────────────────────

export async function padamPerbelanjaan(perbelanjaanId: string, fasilitiId: string) {
  const { supabase, userProfile } = await getCurrentUser()

  if (!hasPermission(userProfile.peranan, 'padam_perbelanjaan')) {
    throw new Error('Access denied')
  }

  // Snapshot sebelum padam untuk butiran audit.
  let padamButiran: Record<string, unknown> = {}
  try {
    const [{ data: lama }, { data: f }] = await Promise.all([
      supabase
        .from('perbelanjaan')
        .select('tarikh, perkara, jumlah_keluar, jumlah_bayar')
        .eq('id', perbelanjaanId)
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
      perkara: lama?.perkara ?? null,
      jumlah_keluar: lama?.jumlah_keluar ?? null,
      jumlah_bayar: lama?.jumlah_bayar ?? null,
      tarikh: lama?.tarikh ?? null,
    }
  } catch {
    /* abaikan */
  }

  const { error } = await supabase
    .from('perbelanjaan')
    .delete()
    .eq('id', perbelanjaanId)
    .eq('fasiliti_id', fasilitiId)
  if (error) throw new Error(error.message)

  try {
    await tulisAudit(supabase, 'padam_perbelanjaan', 'fasiliti', fasilitiId, padamButiran)
  } catch {
    /* best-effort */
  }

  revalidatePath('/dashboard', 'layout')
}
