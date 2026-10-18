import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

// ─── Kelulusan susulan ─────────────────────────────────────────────────────────
// Peraturan: admin / superadmin / pengurus tidak perlu kelulusan — ciptaan
// mereka dianggap diluluskan serta-merta. Hanya pegawai_susulan (staff /
// assigned officer) perlu submit follow-up untuk kelulusan admin/superadmin.
// (Pengurus termasuk kerana mereka memegang hak kelulusan
// `edit_susulan_orang_lain` — sama seperti admin.)

const APPROVER_ROLES = ['superadmin', 'admin', 'pengurus'] as const

/** True bila peranan mencipta susulan yang auto-diluluskan. */
export function isAutoApprovedRole(peranan: string): boolean {
  return (APPROVER_ROLES as readonly string[]).includes(peranan)
}

/**
 * Putuskan susulan tanpa RPC `traceo_lulus_susulan` (RPC tersebut hanya
 * membenarkan admin/pengurus — superadmin ditolak di peringkat DB).
 * Digunakan untuk:
 *  1. Auto-approve ciptaan approver sejurus selepas insert.
 *  2. Kelulusan manual oleh superadmin.
 *
 * Idempoten: hanya baris `menunggu` disentuh (`WHERE status = menunggu`
 * mengekalkan semantik "keputusan adalah muktamad"), dan audit `lulus_susulan`
 * ditulis hanya bila keputusan benar-benar berubah — selamat dipanggil
 * selepas migration 028 yang auto-approve di peringkat DB.
 *
 * Pulangkan true bila keputusan ditulis, false bila rekod sudah diputuskan.
 */
export async function putuskanSusulan(
  supabase: SupabaseClient,
  args: {
    susulanId: string
    keputusan: 'diluluskan' | 'ditolak'
    approverId: string
    butiran: Record<string, unknown>
  }
): Promise<boolean> {
  const { data, error } = await supabase
    .from('susulan')
    .update({
      status_kelulusan: args.keputusan,
      diluluskan_oleh: args.approverId,
      diluluskan_pada: new Date().toISOString(),
    })
    .eq('id', args.susulanId)
    .eq('status_kelulusan', 'menunggu')
    .select('id')

  if (error) throw new Error(`Failed to update approval: ${error.message}`)
  if (!data || data.length === 0) return false

  // Audit kelulusan — dibenarkan oleh polisi `log_audit_insert`
  // (tindakan `lulus_susulan`, user_id = perekod sendiri).
  const { error: auditError } = await supabase.from('log_audit').insert({
    user_id: args.approverId,
    tindakan: 'lulus_susulan',
    entiti_jenis: 'susulan',
    entiti_id: args.susulanId,
    butiran: { ...args.butiran, status_kelulusan: args.keputusan },
  })
  if (auditError) console.error('[Audit Error]', auditError)

  return true
}
