'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { hasPermission } from '@/lib/auth/permissions'
import { uploadFile, deleteFile, getFileType, validateFileBatch, verifyFileSignature, sanitizeFileName, mapLimit } from '@/lib/storage/cloudinary'
import { rateLimitAction } from '@/lib/ratelimit'
import { susulanSchema, fd, parseOrThrow } from '@/lib/validation'
import { buildPerubahan, snippet } from '@/lib/audit-describe'
import { isAutoApprovedRole, putuskanSusulan } from '@/lib/susulan-kelulusan'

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

// ─── Tambah Susulan Tanah ────────────────────────────────────────────────────

export async function tambahSusulanTanah(tanahId: string, formData: FormData) {
  const { supabase, userProfile } = await getCurrentUser()

  if (!hasPermission(userProfile.peranan, 'tambah_susulan')) {
    throw new Error('Access denied')
  }

  const rl = await rateLimitAction('susulan_tanah_tambah', 20, 60, userProfile.id)
  if (!rl.ok) {
    throw new Error(
      `Too many requests. Please wait ${rl.retryAfterSeconds}s before trying again.`
    )
  }

  const susulanId = crypto.randomUUID()

  const susulan = parseOrThrow(susulanSchema, {
    tarikh_susulan: fd(formData, 'tarikh_susulan'),
    catatan: fd(formData, 'catatan'),
  })

  // Upload fail ke Cloudinary dahulu (side-effect luar). Selari concurrency 3.
  const files = formData.getAll('lampiran') as File[]
  const batch = validateFileBatch(files)
  if (batch.errors.length > 0) {
    throw new Error(batch.errors.join(' '))
  }
  const lampiran: { url_fail: string; jenis_fail: string; nama_asal: string }[] = []
  const failed: string[] = []
  await mapLimit(batch.valid, 3, async (file) => {
    if (!(await verifyFileSignature(file))) {
      failed.push(`'${file.name}': file content does not match its type.`)
      return
    }
    const uploaded = await uploadFile(file, `susulan/${susulanId}`)
    if (uploaded) {
      lampiran.push({
        url_fail: uploaded.url,
        jenis_fail: getFileType(file),
        nama_asal: sanitizeFileName(file.name),
      })
    } else {
      failed.push(`'${file.name}': upload failed. Please try again.`)
    }
  })
  if (failed.length > 0) {
    await Promise.all(lampiran.map((l) => deleteFile(l.url_fail)))
    throw new Error(failed.join(' '))
  }

  // Identiti lot untuk butiran audit (best-effort).
  let lotInfo: { no_lot: string | null; tempat: string | null } = {
    no_lot: null,
    tempat: null,
  }
  try {
    const { data: t } = await supabase
      .from('tanah_jv')
      .select('no_lot, tempat')
      .eq('id', tanahId)
      .single()
    if (t) lotInfo = { no_lot: t.no_lot, tempat: t.tempat }
  } catch {
    /* abaikan */
  }

  // Atomic: susulan + lampiran + audit in a single transaction
  const { error } = await supabase.rpc('traceo_tambah_susulan', {
    p_id: susulanId,
    p_fasiliti_id: null,
    p_tanah_id: tanahId,
    p_tarikh_susulan: susulan.tarikh_susulan,
    p_catatan: susulan.catatan,
    p_lampiran: lampiran.length > 0 ? lampiran : [],
    p_butiran: {
      tanah_id: tanahId,
      no_lot: lotInfo.no_lot,
      tempat: lotInfo.tempat,
      tarikh_susulan: susulan.tarikh_susulan,
      catatan: snippet(susulan.catatan),
      lampiran_count: lampiran.length,
    },
  })

  if (error) {
    // Compensate external side-effect: remove uploaded files
    await Promise.all(lampiran.map((l) => deleteFile(l.url_fail)))
    throw new Error(`Failed to save follow-up: ${error.message}`)
  }

  // Admin/superadmin/pengurus tidak perlu kelulusan — ciptaan mereka
  // diluluskan serta-merta. Hanya submission officer yang kekal 'menunggu'.
  if (isAutoApprovedRole(userProfile.peranan)) {
    try {
      await putuskanSusulan(supabase, {
        susulanId,
        keputusan: 'diluluskan',
        approverId: userProfile.id,
        butiran: {
          tanah_id: tanahId,
          no_lot: lotInfo.no_lot,
          tempat: lotInfo.tempat,
          tarikh_susulan: susulan.tarikh_susulan,
          auto: true,
        },
      })
    } catch (err) {
      // Best-effort: rekod sudah disimpan sebagai 'menunggu' dan boleh
      // diluluskan manual — jangan gagalkan keseluruhan simpan.
      console.error('[autoApproveSusulan]', err)
    }
  }

  revalidatePath('/dashboard/approvals')
  revalidatePath('/dashboard/susulan')
  revalidatePath(`/dashboard/tanah-jv/${tanahId}`)
  redirect(`/dashboard/tanah-jv/${tanahId}`)
}

// ─── Edit Susulan Tanah ──────────────────────────────────────────────────────

export async function editSusulanTanah(susulanId: string, tanahId: string, formData: FormData) {
  const { supabase, userProfile } = await getCurrentUser()

  if (!hasPermission(userProfile.peranan, 'edit_susulan_sendiri')) {
    throw new Error('Access denied')
  }

  const rl = await rateLimitAction('susulan_tanah_edit', 20, 60, userProfile.id)
  if (!rl.ok) {
    throw new Error(
      `Too many requests. Please wait ${rl.retryAfterSeconds}s before trying again.`
    )
  }

  // Ownership check for pegawai_susulan is enforced inside the transaction
  // function via RLS (susulan_update policy). Atomic: update + audit.
  const validated = parseOrThrow(susulanSchema, {
    tarikh_susulan: fd(formData, 'tarikh_susulan'),
    catatan: fd(formData, 'catatan'),
  })
  // Snapshot + identiti lot untuk diff audit.
  let editButiran: Record<string, unknown> = { tanah_id: tanahId }
  try {
    const [{ data: lama }, { data: t }] = await Promise.all([
      supabase.from('susulan').select('tarikh_susulan, catatan').eq('id', susulanId).single(),
      supabase.from('tanah_jv').select('no_lot, tempat').eq('id', tanahId).single(),
    ])
    editButiran = {
      tanah_id: tanahId,
      no_lot: t?.no_lot ?? null,
      tempat: t?.tempat ?? null,
      perubahan: buildPerubahan(
        ((lama ?? {}) as Record<string, unknown>),
        { tarikh_susulan: validated.tarikh_susulan, catatan: validated.catatan },
        ['tarikh_susulan', 'catatan']
      ),
    }
  } catch {
    /* abaikan */
  }

  const { error } = await supabase.rpc('traceo_edit_susulan', {
    p_id: susulanId,
    p_tarikh_susulan: validated.tarikh_susulan,
    p_catatan: validated.catatan,
    p_butiran: editButiran,
  })

  if (error) throw new Error(`Failed to update: ${error.message}`)

  revalidatePath('/dashboard/approvals')
  revalidatePath('/dashboard/susulan')
  revalidatePath(`/dashboard/tanah-jv/${tanahId}`)
  redirect(`/dashboard/tanah-jv/${tanahId}`)
}

// ─── Lulus / Tolak Susulan Tanah (approval workflow) ────────────────────────
// Only admin/pengurus may approve. Enforced inside traceo_lulus_susulan.
export async function lulusSusulanTanah(
  susulanId: string,
  tanahId: string,
  keputusan: 'diluluskan' | 'ditolak'
) {
  const { supabase, userProfile } = await getCurrentUser()

  if (!hasPermission(userProfile.peranan, 'edit_susulan_orang_lain')) {
    throw new Error('Access denied')
  }

  const rl = await rateLimitAction('susulan_tanah_lulus', 20, 60, userProfile.id)
  if (!rl.ok) {
    throw new Error(
      `Too many requests. Please wait ${rl.retryAfterSeconds}s before trying again.`
    )
  }

  // Keputusan muktamad — hanya 'menunggu' boleh diputuskan.
  const { data: semasa } = await supabase
    .from('susulan')
    .select('status_kelulusan, tarikh_susulan, catatan')
    .eq('id', susulanId)
    .single()
  if (!semasa) throw new Error('Follow-up not found')
  if (semasa.status_kelulusan !== 'menunggu') {
    throw new Error('Follow-up already decided and cannot be changed')
  }

  let lulusButiran: Record<string, unknown> = { tanah_id: tanahId }
  try {
    const { data: t } = await supabase
      .from('tanah_jv')
      .select('no_lot, tempat')
      .eq('id', tanahId)
      .single()
    lulusButiran = {
      tanah_id: tanahId,
      no_lot: t?.no_lot ?? null,
      tempat: t?.tempat ?? null,
      keputusan,
      tarikh_susulan: semasa.tarikh_susulan,
      catatan: snippet(semasa.catatan),
    }
  } catch {
    /* abaikan */
  }

  // RPC traceo_lulus_susulan hanya membenarkan admin/pengurus di peringkat
  // DB — superadmin putuskan terus (polisi bypass + RLS membenarkan).
  if (userProfile.peranan === 'superadmin') {
    const decided = await putuskanSusulan(supabase, {
      susulanId,
      keputusan,
      approverId: userProfile.id,
      butiran: lulusButiran,
    })
    if (!decided) throw new Error('Follow-up already decided and cannot be changed')
  } else {
    const { error } = await supabase.rpc('traceo_lulus_susulan', {
      p_id: susulanId,
      p_kelulusan: keputusan,
      p_butiran: lulusButiran,
    })
    if (error) throw new Error(`Failed to update approval: ${error.message}`)
  }

  // Bust cache approvals page + tanah detail. Tanpa revalidate approvals,
  // staleTimes client cache bagi senarai lama balik selepas router.refresh().
  revalidatePath('/dashboard/approvals')
  revalidatePath(`/dashboard/tanah-jv/${tanahId}`)
}

// ─── Padam Susulan Tanah ─────────────────────────────────────────────────────

export async function padamSusulanTanah(susulanId: string, tanahId: string) {
  const { supabase, userProfile } = await getCurrentUser()

  if (!hasPermission(userProfile.peranan, 'padam_susulan')) {
    throw new Error('Access denied')
  }

  const rl = await rateLimitAction('susulan_tanah_padam', 20, 60, userProfile.id)
  if (!rl.ok) {
    throw new Error(
      `Too many requests. Please wait ${rl.retryAfterSeconds}s before trying again.`
    )
  }

  // Snapshot sebelum padam untuk butiran audit.
  let padamButiran: Record<string, unknown> = { tanah_id: tanahId }
  try {
    const [{ data: lama }, { data: t }] = await Promise.all([
      supabase.from('susulan').select('tarikh_susulan, catatan').eq('id', susulanId).single(),
      supabase.from('tanah_jv').select('no_lot, tempat').eq('id', tanahId).single(),
    ])
    padamButiran = {
      tanah_id: tanahId,
      no_lot: t?.no_lot ?? null,
      tempat: t?.tempat ?? null,
      tarikh_susulan: lama?.tarikh_susulan ?? null,
      catatan: snippet(lama?.catatan),
    }
  } catch {
    /* abaikan */
  }

  // Atomic: delete susulan (cascades lampiran) + audit in one transaction.
  // Ownership for pegawai_susulan enforced via RLS inside the function.
  const { data: lampiranUrls, error } = await supabase.rpc('traceo_padam_susulan', {
    p_id: susulanId,
    p_butiran: padamButiran,
  })
  if (error) throw new Error(`Failed to delete: ${error.message}`)

  // Compensate external side-effect: remove Cloudinary files after commit
  const urls: string[] = Array.isArray(lampiranUrls) ? lampiranUrls : []
  await Promise.all(urls.map((u) => deleteFile(u)))

  revalidatePath('/dashboard/approvals')
  revalidatePath('/dashboard/susulan')
  revalidatePath(`/dashboard/tanah-jv/${tanahId}`)
  return { ok: true as const }
}
