-- =============================================================
-- Migration 035: Edit (kemaskini) rekod bayaran & perbelanjaan
-- Membolehkan pembetulan rekod yang tersilap key in.
-- - RLS UPDATE bayaran untuk admin/pengurus + pegawai bagi rekod sendiri.
--   (perbelanjaan_update sudah wujud dalam migration 026.)
-- - Aksi audit 'kemaskini_bayaran' & 'kemaskini_perbelanjaan' didaftarkan.
-- =============================================================
BEGIN;

-- ─── RLS UPDATE: admin/pengurus + pegawai bagi rekod sendiri ──────────────
DROP POLICY IF EXISTS "bayaran_update" ON public.bayaran;
CREATE POLICY "bayaran_update"
  ON public.bayaran FOR UPDATE
  TO authenticated
  USING (
    (SELECT get_current_user_role()) IN ('admin', 'pengurus')
    OR (
      (SELECT get_current_user_role()) = 'pegawai_susulan'
      AND dicatat_oleh = (SELECT get_current_user_id())
    )
  )
  WITH CHECK (
    (SELECT get_current_user_role()) IN ('admin', 'pengurus')
    OR (
      (SELECT get_current_user_role()) = 'pegawai_susulan'
      AND dicatat_oleh = (SELECT get_current_user_id())
    )
  );

-- ─── Superadmin bypass ────────────────────────────────────────────────────
DROP POLICY IF EXISTS "superadmin_bypass_bayaran" ON public.bayaran;
CREATE POLICY "superadmin_bypass_bayaran"
  ON public.bayaran
  FOR ALL
  TO authenticated
  USING ((SELECT get_current_user_role()) = 'superadmin')
  WITH CHECK ((SELECT get_current_user_role()) = 'superadmin');

-- ─── Audit: benarkan tindakan kemaskini bayaran & perbelanjaan ────────────
DROP POLICY IF EXISTS "log_audit_insert" ON public.log_audit;
CREATE POLICY "log_audit_insert"
  ON public.log_audit FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT get_current_user_id())
    AND tindakan IN (
      'cipta_fasiliti', 'edit_fasiliti', 'padam_fasiliti', 'kemaskini_pegawai',
      'cipta_susulan', 'edit_susulan', 'padam_susulan', 'lulus_susulan',
      'cipta_tanah_jv', 'edit_tanah_jv', 'padam_tanah_jv',
      'cipta_pengguna', 'kemaskini_pengguna', 'kemaskini_status_pengguna',
      'kemaskini_peranan', 'kemaskini_profil', 'tukar_kata_laluan',
      'tambah_bayaran', 'kemaskini_bayaran', 'padam_bayaran',
      'tambah_perbelanjaan', 'kemaskini_perbelanjaan', 'padam_perbelanjaan',
      'tambah_lampiran', 'padam_lampiran',
      'jana_kronologi', 'eksport_excel', 'eksport_ringkasan'
    )
    AND entiti_jenis IN ('fasiliti', 'susulan', 'lampiran', 'tanah_jv', 'user')
  );

CREATE OR REPLACE FUNCTION public.traceo_audit(
  p_tindakan text,
  p_entiti_jenis text,
  p_entiti_id uuid DEFAULT NULL,
  p_butiran jsonb DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
BEGIN
  SELECT id INTO v_user_id FROM public.users WHERE auth_id = (SELECT auth.uid());
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not logged in';
  END IF;

  IF p_tindakan NOT IN (
    'jana_kronologi', 'eksport_excel', 'eksport_ringkasan',
    'tambah_bayaran', 'kemaskini_bayaran', 'padam_bayaran',
    'tambah_perbelanjaan', 'kemaskini_perbelanjaan', 'padam_perbelanjaan',
    'tambah_lampiran', 'padam_lampiran',
    'kemaskini_profil', 'tukar_kata_laluan'
  ) THEN
    RAISE EXCEPTION 'Tindakan audit tidak dibenarkan: %', p_tindakan;
  END IF;

  IF p_entiti_jenis NOT IN ('fasiliti', 'susulan', 'lampiran', 'tanah_jv', 'user') THEN
    RAISE EXCEPTION 'Entiti audit tidak dibenarkan: %', p_entiti_jenis;
  END IF;

  INSERT INTO public.log_audit (user_id, tindakan, entiti_jenis, entiti_id, butiran)
  VALUES (v_user_id, p_tindakan, p_entiti_jenis, p_entiti_id, p_butiran);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.traceo_audit(text, text, uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.traceo_audit(text, text, uuid, jsonb) TO authenticated;

COMMIT;
