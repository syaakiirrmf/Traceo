'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { hasPermission } from '@/lib/auth/permissions'
import { rateLimitAction } from '@/lib/ratelimit'
import { bayaranSchema, fd, parseOrThrow } from '@/lib/validation'
import { invalidateDashboardMetricsCache } from '@/lib/dashboard/metrics'
import { tulisAudit } from '@/lib/audit'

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

// ─── Tambah Bayaran ──────────────────────────────────────────────────────────

export async function tambahBayaran(fasilitiId: string, formData: FormData) {
  const { supabase, userProfile } = await getCurrentUser()

  if (!hasPermission(userProfile.peranan, 'tambah_bayaran')) {
    throw new Error('Access denied')
  }

  const rl = await rateLimitAction('bayaran_tambah', 20, 60, userProfile.id)
  if (!rl.ok) {
    throw new Error(`Too many requests. Please wait ${rl.retryAfterSeconds}s before trying again.`)
  }

  const bayaran = parseOrThrow(bayaranSchema, {
    tarikh_bayar: fd(formData, 'tarikh_bayar'),
    jumlah: fd(formData, 'jumlah'),
    jenis: fd(formData, 'jenis'),
    catatan: fd(formData, 'catatan') || null,
  })

  const { error } = await supabase.from('bayaran').insert({
    id: crypto.randomUUID(),
    fasiliti_id: fasilitiId,
    tarikh_bayar: bayaran.tarikh_bayar,
    jumlah: bayaran.jumlah,
    jenis: bayaran.jenis,
    catatan: bayaran.catatan,
    dicatat_oleh: userProfile.id,
  })
  if (error) throw new Error(error.message)

  // Kira semula baki tunggakan: ambil jumlah_tunggakan asal + semua bayaran,
  // kemudian update fasiliti supaya dashboard KPI sentiasa cermin nilai terkini.
  try {
    const [{ data: fasilitiData }, { data: semuaBayaran }] = await Promise.all([
      supabase
        .from('fasiliti')
        .select('jumlah_tunggakan_semasa, jumlah_waive_md, status_fasiliti')
        .eq('id', fasilitiId)
        .single(),
      supabase.from('bayaran').select('jumlah').eq('fasiliti_id', fasilitiId),
    ])
    if (fasilitiData && fasilitiData.status_fasiliti !== 'selesai') {
      const totalBayarDibuat = (semuaBayaran ?? []).reduce(
        (s, b) => s + (Number(b.jumlah) || 0),
        0
      )
      const gross =
        Number(fasilitiData.jumlah_tunggakan_semasa) || 0
      const waived = Number(fasilitiData.jumlah_waive_md) || 0
      const bakiBaru = Math.max(0, gross - waived - totalBayarDibuat)
      await supabase
        .from('fasiliti')
        .update({ jumlah_tunggakan_semasa: bakiBaru })
        .eq('id', fasilitiId)
    }
  } catch {
    /* best-effort — jangan gagalkan operasi utama */
  }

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
      tarikh_bayar: bayaran.tarikh_bayar,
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

  if (!hasPermission(userProfile.peranan, 'padam_bayaran')) {
    throw new Error('Access denied')
  }

  // Snapshot sebelum padam — ambil jumlah bayaran yang akan dipadam juga.
  let padamButiran: Record<string, unknown> = {}
  let jumlahDipadam = 0
  try {
    const [{ data: lama }, { data: f }] = await Promise.all([
      supabase
        .from('bayaran')
        .select('tarikh_bayar, jumlah, jenis')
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
      tarikh_bayar: lama?.tarikh_bayar ?? null,
    }
    jumlahDipadam = Number(lama?.jumlah) || 0
  } catch {
    /* abaikan */
  }

  const { error } = await supabase
    .from('bayaran')
    .delete()
    .eq('id', bayaranId)
    .eq('fasiliti_id', fasilitiId)
  if (error) throw new Error(error.message)

  // Kira semula baki selepas padam — semua bayaran yang tinggal.
  try {
    const [{ data: fasilitiData }, { data: semuaBayaran }] = await Promise.all([
      supabase
        .from('fasiliti')
        .select('jumlah_tunggakan_semasa, jumlah_waive_md, status_fasiliti')
        .eq('id', fasilitiId)
        .single(),
      supabase.from('bayaran').select('jumlah').eq('fasiliti_id', fasilitiId),
    ])
    if (fasilitiData && fasilitiData.status_fasiliti !== 'selesai') {
      const totalBayarTinggal = (semuaBayaran ?? []).reduce(
        (s, b) => s + (Number(b.jumlah) || 0),
        0
      )
      const gross = Number(fasilitiData.jumlah_tunggakan_semasa) || 0
      const waived = Number(fasilitiData.jumlah_waive_md) || 0
      // Baki = gross - waived - bayaran yang masih ada (yang dipadam dah tiada)
      const bakiBaru = Math.max(0, gross - waived - totalBayarTinggal + jumlahDipadam)
      await supabase
        .from('fasiliti')
        .update({ jumlah_tunggakan_semasa: bakiBaru })
        .eq('id', fasilitiId)
    }
  } catch {
    /* best-effort */
  }

  try {
    await tulisAudit(supabase, 'padam_bayaran', 'fasiliti', fasilitiId, padamButiran)
  } catch {
    /* best-effort */
  }

  await invalidateDashboardMetricsCache()
  revalidatePath('/dashboard', 'layout')
}
