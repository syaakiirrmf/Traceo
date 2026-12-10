-- =============================================================
-- Migration 040: traceo_paut_auth selamat, kunci jadual backup, indeks
--
-- 1. traceo_paut_auth
--    039 hanya mencipta fungsi ini jika belum wujud. DB live sudah ada versi
--    lama: SECURITY DEFINER (memintas RLS), tiada sekatan superadmin dan
--    tiada semakan auth_id IS NULL. Admin boleh memaut auth_id akaun
--    superadmin kepada identiti auth miliknya sendiri lalu log masuk sebagai
--    superadmin. Diganti dengan versi 039: SECURITY INVOKER, hanya akaun
--    legasi (auth_id NULL), akaun superadmin hanya oleh superadmin.
--    Audit guna 'kemaskini_pengguna' (+ butiran.paut_auth) kerana
--    'paut_auth' tiada dalam whitelist log_audit_insert.
--
-- 2. Jadual *_backup_20260913
--    RLS tidak dihidupkan dan anon/authenticated ada semua keistimewaan,
--    jadi sesiapa yang ada anon key boleh baca/ubah salinan data penuh
--    melalui PostgREST. 030 tidak pernah dijalankan pada live. Diulang di
--    sini (idempoten): ENABLE RLS + REVOKE; service_role masih boleh baca.
--
-- 3. Indeks
--    - Gugur indeks pendua bayaran_fasiliti_idx (sama dengan
--      bayaran_fasiliti_id_idx).
--    - Indeks untuk 4 foreign key tanpa indeks (advisor 0001).
--
-- 4. lampiran_url_cloudinary_check → VALIDATE (semua rekod sedia ada
--    sudah URL Cloudinary pada 2026-12-09).
--
-- Tiada data diubah.
-- =============================================================
BEGIN;

-- ─── 1. traceo_paut_auth ──────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.traceo_paut_auth(
  p_pengguna_id uuid,
  p_auth_id uuid
) RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_role user_role := get_current_user_role();
  v_peranan user_role;
BEGIN
  IF v_role IS NULL OR v_role NOT IN ('admin', 'superadmin') THEN
    RAISE EXCEPTION 'Access denied: admin or superadmin required';
  END IF;

  SELECT peranan INTO v_peranan FROM users WHERE id = p_pengguna_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pengguna tidak dijumpai';
  END IF;
  IF v_peranan = 'superadmin' AND v_role <> 'superadmin' THEN
    RAISE EXCEPTION 'Access denied: only superadmin can manage superadmin accounts';
  END IF;

  -- Hanya akaun legasi (belum dipaut) boleh dipaut.
  UPDATE users SET auth_id = p_auth_id
  WHERE id = p_pengguna_id AND auth_id IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Akaun sudah dipautkan';
  END IF;

  INSERT INTO log_audit (user_id, tindakan, entiti_jenis, entiti_id, butiran)
  VALUES (get_current_user_id(), 'kemaskini_pengguna', 'user', p_pengguna_id,
          jsonb_build_object('paut_auth', true, 'auth_id', p_auth_id));
END;
$$;

REVOKE ALL ON FUNCTION public.traceo_paut_auth(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.traceo_paut_auth(uuid, uuid) TO authenticated;

-- ─── 2. Kunci jadual backup ───────────────────────────────────────────────
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'fasiliti_backup_20260913',
    'fasiliti_pegawai_backup_20260913',
    'lampiran_backup_20260913',
    'log_audit_backup_20260913',
    'susulan_backup_20260913',
    'tanah_jv_backup_20260913'
  ]
  LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated', t);
    END IF;
  END LOOP;
END
$$;

-- ─── 3. Indeks ────────────────────────────────────────────────────────────
DROP INDEX IF EXISTS public.bayaran_fasiliti_idx;
CREATE INDEX IF NOT EXISTS bayaran_fasiliti_id_idx ON public.bayaran (fasiliti_id);

CREATE INDEX IF NOT EXISTS idx_bayaran_dicatat_oleh      ON public.bayaran (dicatat_oleh);
CREATE INDEX IF NOT EXISTS idx_fasiliti_waive_md_oleh    ON public.fasiliti (waive_md_oleh);
CREATE INDEX IF NOT EXISTS idx_perbelanjaan_dicatat_oleh ON public.perbelanjaan (dicatat_oleh);
CREATE INDEX IF NOT EXISTS idx_susulan_diluluskan_oleh   ON public.susulan (diluluskan_oleh);

-- ─── 4. Sahkan constraint URL lampiran ────────────────────────────────────
ALTER TABLE public.lampiran VALIDATE CONSTRAINT lampiran_url_cloudinary_check;

COMMIT;
