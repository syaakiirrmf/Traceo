'use server'

import { facilityBalance } from '@/lib/arrears'
import { jumlahDividen } from '@/lib/dividen'
import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { isAllowed } from '@/lib/auth/authorize'
import { rateLimitAction } from '@/lib/ratelimit'
import {
  fasilitiSchema,
  fd,
  parseOrThrow,
  pegawaiIdsSchema,
  waiveMdSchema,
  type FasilitiInput,
} from '@/lib/validation'
import { buildPerubahan, FASILITI_DIFF_FIELDS } from '@/lib/audit-describe'
import { invalidateDashboardMetricsCache } from '@/lib/dashboard/metrics'
import { sendOverdueEmail, getAdminEmails } from '@/lib/email'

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

function buildFasilitiPayload(formData: FormData) {
  const raw = {
    kategori: fd(formData, 'kategori'),
    pembiaya_modal: fd(formData, 'pembiaya_modal'),
    nama_peminjam: fd(formData, 'nama_peminjam'),
    jumlah_pembiayaan: fd(formData, 'jumlah_pembiayaan'),
    tarikh_mula: fd(formData, 'tarikh_mula'),
    tarikh_tamat: fd(formData, 'tarikh_tamat'),
    ringkasan_cagaran: fd(formData, 'ringkasan_cagaran') ?? '',
    nilai_cagaran: fd(formData, 'nilai_cagaran'),
    jumlah_tunggakan_semasa: '',
    status_fasiliti: fd(formData, 'status_fasiliti'),
    cara_selesai: fd(formData, 'cara_selesai'),
    catatan_am: fd(formData, 'catatan_am'),
    kadar_dividen: fd(formData, 'kadar_dividen'),
    perkongsian_keuntungan: fd(formData, 'perkongsian_keuntungan'),
    tunggakan_dividen: fd(formData, 'tunggakan_dividen'),
    caj_lewat: fd(formData, 'caj_lewat'),
    bayaran_tambahan: fd(formData, 'bayaran_tambahan'),
    penerima_dividen: fd(formData, 'penerima_dividen'),
    dividen_bulanan: fd(formData, 'dividen_bulanan'),
    tempoh_dividen_bulan: fd(formData, 'tempoh_dividen_bulan'),
    jumlah_dividen_tempoh: fd(formData, 'jumlah_dividen_tempoh'),
    penama_aset: fd(formData, 'penama_aset'),
    status_pindahmilik: fd(formData, 'status_pindahmilik'),
    nama_kontraktor: fd(formData, 'nama_kontraktor'),
    harga_jualan: fd(formData, 'harga_jualan'),
    tahun_projek: fd(formData, 'tahun_projek'),
    pegawai_ids: formData.getAll('pegawai_ids').filter((v): v is string => typeof v === 'string'),
  }
  const v: FasilitiInput = parseOrThrow(fasilitiSchema, raw)

  // ─── Structured dividend period (JV1 / JV3 only) ───────────────────────────
  // Total boleh di-override oleh user. Hanya auto-kira bila medan total
  // dihantar kosong (client yang edit manual sentiasa hantar nilai).
  const rawJumlahDividenTempoh = fd(formData, 'jumlah_dividen_tempoh')
  const isJV2 = v.kategori === 'jv_tanah'
  const dividen_bulanan = isJV2 ? 0 : v.dividen_bulanan
  const tempoh_dividen_bulan = isJV2 ? null : v.tempoh_dividen_bulan
  const autoJumlahDividenTempoh =
    Math.round(dividen_bulanan * (tempoh_dividen_bulan ?? 0) * 100) / 100
  const jumlah_dividen_tempoh = isJV2
    ? 0
    : rawJumlahDividenTempoh === null || rawJumlahDividenTempoh.trim() === ''
      ? autoJumlahDividenTempoh
      : v.jumlah_dividen_tempoh

  const { pegawai_ids, ...rest } = v
  void pegawai_ids
  // Peraturan cara selesai (server-side, bukan bergantung pada form):
  // status selesai mesti ada cara (default bayaran_penuh); status lain mesti null.
  const cara_selesai = v.status_fasiliti === 'selesai' ? (v.cara_selesai ?? 'bayaran_penuh') : null
  return {
    payload: {
      ...rest,
      // The database subtracts recorded payments atomically on save.
      jumlah_tunggakan_semasa: facilityBalance({ ...v, jumlah_dividen_tempoh }, 0),
      cara_selesai,
      dividen_bulanan,
      tempoh_dividen_bulan,
      jumlah_dividen_tempoh,
      penerima_dividen: isJV2 ? [] : v.penerima_dividen,
      ...(!isJV2 && v.penerima_dividen.length ? jumlahDividen(v.penerima_dividen) : {}),
    },
    pegawaiIds: v.pegawai_ids,
  }
}

async function notifyOverdue(
  supabase: Awaited<ReturnType<typeof createClient>>,
  fasilitiId: string
) {
  try {
    const { data: fasiliti } = await supabase
      .from('fasiliti')
      .select('kod_rujukan, nama_peminjam, jumlah_tunggakan_semasa')
      .eq('id', fasilitiId)
      .single()
    const emails = await getAdminEmails(supabase)
    if (!fasiliti || emails.length === 0) return
    await Promise.all(
      emails.map((to) =>
        sendOverdueEmail(to, {
          kod_rujukan: fasiliti.kod_rujukan,
          nama_peminjam: fasiliti.nama_peminjam,
          jumlah_tunggakan: Number(fasiliti.jumlah_tunggakan_semasa) || 0,
        })
      )
    )
  } catch (err) {
    console.error('[notifyOverdue]', err)
  }
}

// ─── Tambah Fasiliti ─────────────────────────────────────────────────────────

export async function tambahFasiliti(formData: FormData) {
  const { supabase, userProfile } = await getCurrentUser()

  if (!(await isAllowed(userProfile, 'tambah_fasiliti'))) {
    throw new Error('Access denied')
  }

  const rl = await rateLimitAction('fasiliti_tambah', 20, 60, userProfile.id)
  if (!rl.ok) {
    throw new Error(`Too many requests. Please wait ${rl.retryAfterSeconds}s before trying again.`)
  }

  const { payload, pegawaiIds } = buildFasilitiPayload(formData)

  const { data: id, error } = await supabase.rpc('traceo_tambah_fasiliti', {
    p_payload: payload,
    p_pegawai_ids: pegawaiIds.length > 0 ? pegawaiIds : null,
    // Butiran audit: identiti + nilai utama (kod_rujukan digabung oleh RPC).
    p_butiran: {
      nama_peminjam: payload.nama_peminjam,
      kategori: payload.kategori,
      jumlah_pembiayaan: payload.jumlah_pembiayaan,
      status_fasiliti: payload.status_fasiliti,
    },
  })

  if (error) throw new Error(`Failed to save: ${error.message}`)

  // Invalidate seluruh dashboard (layout) supaya KPI, summary, dan senarai
  // semua terpapar data terbaru tanpa tunggu stale cache expire.
  await invalidateDashboardMetricsCache()
  revalidatePath('/dashboard', 'layout')
  redirect(`/dashboard/fasiliti/${id}`)
}

// ─── Edit Fasiliti ───────────────────────────────────────────────────────────

export async function editFasiliti(fasilitiId: string, formData: FormData) {
  const { supabase, userProfile } = await getCurrentUser()

  if (!(await isAllowed(userProfile, 'edit_fasiliti'))) {
    throw new Error('Access denied')
  }

  // NOTA prestasi (No.1): tiada Redis rate-limit di laluan edit. Borang dalaman
  // yang sudah melepasi auth + RBAC tidak perlu bayar ~200ms ke Upstash setiap
  // save. Rate-limit KEKAL untuk login/eksport (permukaan awam / berat).
  const { payload } = buildFasilitiPayload(formData)

  // ─── Waived by MD — hanya superadmin/admin/pengurus boleh set (RPC turut
  // menguatkuasakan benda sama di DB). Jumlah > 0 merekod siapa + bila;
  // jumlah 0/kosong memadam waiver sedia ada (sebab/oleh/pada → NULL).
  // Bukan approver: abaikan medan waiver sepenuhnya.
  let waiver = {
    jumlah_waive_md: 0,
    sebab_waive_md: null as string | null,
    waive_md_oleh: null as string | null,
    waive_md_pada: null as string | null,
  }
  if (
    userProfile.peranan === 'superadmin' ||
    userProfile.peranan === 'admin' ||
    userProfile.peranan === 'pengurus'
  ) {
    const w = parseOrThrow(waiveMdSchema, {
      jumlah_waive_md: fd(formData, 'jumlah_waive_md') ?? '',
      sebab_waive_md: fd(formData, 'sebab_waive_md'),
    })
    if (w.jumlah_waive_md > 0) {
      waiver = {
        jumlah_waive_md: w.jumlah_waive_md,
        sebab_waive_md: w.sebab_waive_md,
        waive_md_oleh: userProfile.id,
        waive_md_pada: new Date().toISOString(),
      }
    }
  }

  // Snapshot sebelum tulis — untuk diff audit (apa sebenarnya berubah).
  // Best-effort: kalau baca gagal, audit tulis tanpa diff (jangan gagalkan save).
  let sebelum: Record<string, unknown> = {}
  try {
    const { data: semasa } = await supabase
      .from('fasiliti')
      .select(
        'kod_rujukan, nama_peminjam, kategori, pembiaya_modal, jumlah_pembiayaan, tarikh_mula, tarikh_tamat, ringkasan_cagaran, nilai_cagaran, jumlah_tunggakan_semasa, status_fasiliti, cara_selesai, catatan_am, kadar_dividen, perkongsian_keuntungan, tunggakan_dividen, caj_lewat, bayaran_tambahan, penerima_dividen, dividen_bulanan, tempoh_dividen_bulan, jumlah_dividen_tempoh, penama_aset, status_pindahmilik, nama_kontraktor, harga_jualan, tahun_projek, jumlah_waive_md, sebab_waive_md'
      )
      .eq('id', fasilitiId)
      .single()
    if (semasa) sebelum = semasa as Record<string, unknown>
  } catch {
    /* abaikan — audit tanpa diff */
  }

  const { error } = await supabase.rpc('traceo_edit_fasiliti', {
    p_id: fasilitiId,
    p_payload: { ...payload, ...waiver },
    // Diff medan {dari → ke} supaya audit trail tunjuk tepat apa berubah.
    p_butiran: {
      kod_rujukan: (sebelum.kod_rujukan as string) ?? null,
      nama_peminjam: (sebelum.nama_peminjam as string) ?? payload.nama_peminjam,
      perubahan: buildPerubahan(
        sebelum,
        { ...payload, ...waiver } as Record<string, unknown>,
        FASILITI_DIFF_FIELDS
      ),
    },
  })

  if (error) throw new Error(`Failed to update: ${error.message}`)

  // Notify the admin/manager team only when a facility BECOMES overdue —
  // editing a facility that is already tertunggak must not re-send the email.
  if (payload.status_fasiliti === 'tertunggak' && sebelum.status_fasiliti !== 'tertunggak') {
    notifyOverdue(supabase, fasilitiId)
  }

  // Revalidate seluruh dashboard — KPI + Action Required + Summary terpapar nilai terkini.
  await invalidateDashboardMetricsCache()
  revalidatePath('/dashboard', 'layout')
  redirect(`/dashboard/fasiliti/${fasilitiId}`)
}

// ─── Padam Fasiliti ──────────────────────────────────────────────────────────

export async function padamFasiliti(fasilitiId: string) {
  const { supabase, userProfile } = await getCurrentUser()

  if (!(await isAllowed(userProfile, 'padam_fasiliti'))) {
    throw new Error('Access denied')
  }

  const rl = await rateLimitAction('fasiliti_padam', 20, 60, userProfile.id)
  if (!rl.ok) {
    throw new Error(`Too many requests. Please wait ${rl.retryAfterSeconds}s before trying again.`)
  }

  // Snapshot identiti sebelum padam — selepas DELETE tiada lagi rekod dibaca.
  let padamButiran: Record<string, unknown> = {}
  try {
    const { data: target } = await supabase
      .from('fasiliti')
      .select('kod_rujukan, nama_peminjam, kategori, status_fasiliti, jumlah_pembiayaan, jumlah_tunggakan_semasa')
      .eq('id', fasilitiId)
      .single()
    if (target) {
      padamButiran = {
        kod_rujukan: target.kod_rujukan,
        nama_peminjam: target.nama_peminjam,
        kategori: target.kategori,
        status_fasiliti: target.status_fasiliti,
        jumlah_pembiayaan: Number(target.jumlah_pembiayaan) || 0,
        jumlah_tunggakan_semasa: Number(target.jumlah_tunggakan_semasa) || 0,
      }
    }
  } catch {
    /* abaikan */
  }

  const { error } = await supabase.rpc('traceo_padam_fasiliti', {
    p_id: fasilitiId,
    p_butiran: padamButiran,
  })
  if (error) throw new Error(`Failed to delete: ${error.message}`)

  await invalidateDashboardMetricsCache()
  revalidatePath('/dashboard', 'layout')
  redirect('/dashboard/fasiliti')
}

// ─── Settle via Asset ────────────────────────────────────────────────────────
// Kes settle bila cagaran dah jadi aset (pindah milik kepada penama / dijual).
// Tindakan satu-klik: status → selesai, cara → melalui_aset, tunggakan → 0
// (settle = cleared; dashboard berhenti kira kes ini sebagai tertunggak).
// Komponen amaun (A/B/C/D) dikekalkan untuk audit; penama + nota pindahmilik
// direkod.

export async function settleViaAsset(fasilitiId: string, formData: FormData) {
  const { supabase, userProfile } = await getCurrentUser()

  if (!(await isAllowed(userProfile, 'edit_fasiliti'))) {
    throw new Error('Access denied')
  }

  const rl = await rateLimitAction('fasiliti_settle', 20, 60, userProfile.id)
  if (!rl.ok) {
    throw new Error(`Too many requests. Please wait ${rl.retryAfterSeconds}s before trying again.`)
  }

  const penama_aset = (fd(formData, 'penama_aset') ?? '').trim()
  if (!penama_aset) throw new Error('Asset nominee is required to settle via asset')
  if (penama_aset.length > 200) throw new Error('Asset nominee must be at most 200 characters')
  const status_pindahmilik = (fd(formData, 'status_pindahmilik') ?? '').trim().slice(0, 200)

  const { data: current, error: fetchError } = await supabase
    .from('fasiliti')
    .select(
      'kod_rujukan, kategori, pembiaya_modal, nama_peminjam, jumlah_pembiayaan, tarikh_mula, tarikh_tamat, ringkasan_cagaran, nilai_cagaran, status_fasiliti, status_pindahmilik, catatan_am, kadar_dividen, perkongsian_keuntungan, tunggakan_dividen, caj_lewat, bayaran_tambahan, penerima_dividen, dividen_bulanan, tempoh_dividen_bulan, jumlah_dividen_tempoh, nama_kontraktor, harga_jualan, tahun_projek'
    )
    .eq('id', fasilitiId)
    .single()
  if (fetchError || !current) throw new Error('Facility not found')
  if (current.status_fasiliti === 'selesai') throw new Error('Facility is already settled')

  const { error } = await supabase.rpc('traceo_edit_fasiliti', {
    p_id: fasilitiId,
    p_payload: {
      ...current,
      penama_aset,
      status_pindahmilik: status_pindahmilik || current.status_pindahmilik,
      status_fasiliti: 'selesai',
      cara_selesai: 'melalui_aset',
      jumlah_tunggakan_semasa: 0,
    },
    p_butiran: {
      kod_rujukan: (current as Record<string, unknown>).kod_rujukan ?? null,
      nama_peminjam: current.nama_peminjam,
      perubahan: {
        status_fasiliti: { dari: current.status_fasiliti, ke: 'selesai' },
        cara_selesai: { dari: null, ke: 'melalui_aset' },
        penama_aset: { dari: null, ke: penama_aset },
      },
    },
  })
  if (error) throw new Error(`Failed to settle: ${error.message}`)

  await invalidateDashboardMetricsCache()
  revalidatePath('/dashboard', 'layout')
  redirect(`/dashboard/fasiliti/${fasilitiId}`)
}

// ─── Kemaskini Penugasan Pegawai ─────────────────────────────────────────────

export async function kemaskiniPegawaiFasiliti(fasilitiId: string, pegawaiIds: string[]) {
  const { supabase, userProfile } = await getCurrentUser()

  if (!(await isAllowed(userProfile, 'edit_fasiliti'))) {
    throw new Error('Access denied')
  }

  const rl = await rateLimitAction('fasiliti_pegawai', 20, 60, userProfile.id)
  if (!rl.ok) {
    throw new Error(`Too many requests. Please wait ${rl.retryAfterSeconds}s before trying again.`)
  }

  const validatedIds = parseOrThrow(pegawaiIdsSchema, pegawaiIds)

  // Nama pegawai + kod fasiliti untuk audit (id sahaja tidak bermakna).
  let pegawaiButiran: Record<string, unknown> = {}
  try {
    const [{ data: f }, { data: users }] = await Promise.all([
      supabase.from('fasiliti').select('kod_rujukan, nama_peminjam').eq('id', fasilitiId).single(),
      validatedIds.length > 0
        ? supabase.from('users').select('nama').in('id', validatedIds)
        : Promise.resolve({ data: [] as { nama: string }[] | null }),
    ])
    pegawaiButiran = {
      kod_rujukan: (f as { kod_rujukan?: string } | null)?.kod_rujukan ?? null,
      nama_peminjam: (f as { nama_peminjam?: string } | null)?.nama_peminjam ?? null,
      pegawai: ((users ?? []) as { nama: string }[]).map((u) => u.nama),
    }
  } catch {
    /* abaikan */
  }

  const { error } = await supabase.rpc('traceo_kemaskini_pegawai', {
    p_fasiliti_id: fasilitiId,
    p_pegawai_ids: validatedIds.length > 0 ? validatedIds : null,
    p_butiran: pegawaiButiran,
  })
  if (error) throw new Error(`Failed to assign officer: ${error.message}`)

  revalidatePath(`/dashboard/fasiliti/${fasilitiId}`)
}

// ─── Senarai Pegawai (untuk modal tugasan) ───────────────────────────────────
// Bacaan ringan yang dipanggil client HANYA bila modal dibuka (No.3c) —
// detail page tidak lagi fetch senarai ini server-side untuk semua pelawat.
export async function senaraiPegawai(): Promise<
  { id: string; nama: string; emel: string; peranan: string }[]
> {
  const { supabase, userProfile } = await getCurrentUser()

  if (!(await isAllowed(userProfile, 'edit_fasiliti'))) {
    throw new Error('Access denied')
  }

  const { data, error } = await supabase
    .from('users')
    .select('id, nama, emel, peranan')
    .eq('status', 'aktif')
    .in('peranan', ['pegawai_susulan', 'pengurus', 'admin'])
    .order('nama', { ascending: true })
  if (error) throw new Error(`Failed to load officers: ${error.message}`)
  return (data ?? []) as { id: string; nama: string; emel: string; peranan: string }[]
}
