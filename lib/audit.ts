import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

// Sentry di-import secara lazy: ia tidak perlu berada dalam graph compile
// server action setiap kali sesuatu mutasi dijalankan. Hanya bila audit gagal.
function reportAuditFailure(extra: Record<string, unknown>) {
  if (process.env.NODE_ENV !== 'production') return
  void import('@sentry/nextjs').then((Sentry) =>
    Sentry.captureMessage('audit_insert_failed', { level: 'warning', extra })
  )
}

type AuditTindakan =
  | 'jana_kronologi'
  | 'eksport_excel'
  | 'eksport_ringkasan'
  | 'tambah_bayaran'
  | 'kemaskini_bayaran'
  | 'padam_bayaran'
  | 'tambah_perbelanjaan'
  | 'kemaskini_perbelanjaan'
  | 'padam_perbelanjaan'
  | 'tambah_lampiran'
  | 'padam_lampiran'
  | 'kemaskini_profil'
  | 'tukar_kata_laluan'
type AuditEntiti = 'fasiliti' | 'susulan' | 'lampiran' | 'tanah_jv' | 'user'

/**
 * Tulis audit via SECURITY DEFINER RPC `traceo_audit`.
 * Best-effort: kegagalan audit tidak menggagalkan eksport,
 * tetapi dilog ke Sentry (menutup jurang forensik #28).
 */
export async function tulisAudit(
  supabase: SupabaseClient,
  tindakan: AuditTindakan,
  entitiJenis: AuditEntiti,
  entitiId: string | null,
  butiran?: Record<string, unknown>
): Promise<void> {
  const { error } = await supabase.rpc('traceo_audit', {
    p_tindakan: tindakan,
    p_entiti_jenis: entitiJenis,
    p_entiti_id: entitiId,
    p_butiran: (butiran ?? null) as unknown as never,
  })
  if (error) {
    reportAuditFailure({ tindakan, entitiJenis, entitiId, message: error.message })
    console.error('[Audit Error]', error)
  }
}
