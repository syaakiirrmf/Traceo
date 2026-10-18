-- ============================================================================
-- Migration 029: Audit Diff for User Management & Profile Actions
--
-- Menambah sokongan perubahan (field-level diff) dalam log_audit untuk:
--   1. traceo_kemaskini_pengguna (nama, emel, peranan)
--   2. traceo_kemaskini_status_pengguna (status lama -> status baharu)
--   3. traceo_kemaskini_peranan (peranan lama -> peranan baharu)
--   4. Kebenaran audit untuk 'tukar_kata_laluan' dalam traceo_audit & RLS policy
-- ============================================================================

-- ─── 1. traceo_kemaskini_pengguna dengan p_butiran & diff automatik ──────────

DROP FUNCTION IF EXISTS traceo_kemaskini_pengguna(uuid, text, text, text);
DROP FUNCTION IF EXISTS traceo_kemaskini_pengguna(uuid, text, text, text, jsonb);

CREATE OR REPLACE FUNCTION traceo_kemaskini_pengguna(
  p_id uuid,
  p_nama text,
  p_emel text,
  p_peranan text,
  p_butiran jsonb DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_role user_role := get_current_user_role();
  v_old_user record;
  v_perubahan jsonb := '{}'::jsonb;
BEGIN
  IF v_role IS NULL OR v_role NOT IN ('admin', 'superadmin') THEN
    RAISE EXCEPTION 'Access denied: admin or superadmin required';
  END IF;

  SELECT id, nama, emel, peranan INTO v_old_user FROM users WHERE id = p_id;

  IF v_old_user.id IS NULL THEN
    RAISE EXCEPTION 'Pengguna tidak dijumpai';
  END IF;

  -- Jika pemanggil dah sediakan perubahan, guna itu; jika tidak, bina secara automatik
  IF p_butiran IS NOT NULL AND p_butiran ? 'perubahan' THEN
    v_perubahan := p_butiran->'perubahan';
  ELSE
    IF v_old_user.nama IS DISTINCT FROM p_nama THEN
      v_perubahan := v_perubahan || jsonb_build_object('nama', jsonb_build_object('dari', v_old_user.nama, 'ke', p_nama));
    END IF;
    IF v_old_user.emel IS DISTINCT FROM p_emel THEN
      v_perubahan := v_perubahan || jsonb_build_object('emel', jsonb_build_object('dari', v_old_user.emel, 'ke', p_emel));
    END IF;
    IF v_old_user.peranan::text IS DISTINCT FROM p_peranan THEN
      v_perubahan := v_perubahan || jsonb_build_object('peranan', jsonb_build_object('dari', v_old_user.peranan, 'ke', p_peranan));
    END IF;
  END IF;

  UPDATE users SET
    nama    = p_nama,
    emel    = p_emel,
    peranan = p_peranan::user_role
  WHERE id = p_id;

  INSERT INTO log_audit (user_id, tindakan, entiti_jenis, entiti_id, butiran)
  VALUES (
    get_current_user_id(),
    'kemaskini_pengguna',
    'user',
    p_id,
    COALESCE(p_butiran, '{}'::jsonb)
    || jsonb_build_object(
      'nama', p_nama,
      'emel_lama', v_old_user.emel,
      'emel_baharu', p_emel,
      'peranan', p_peranan,
      'perubahan', v_perubahan
    )
  );
END;
$$;

GRANT EXECUTE ON FUNCTION traceo_kemaskini_pengguna(uuid, text, text, text, jsonb) TO authenticated;


-- ─── 2. traceo_kemaskini_status_pengguna dengan diff ─────────────────────────

DROP FUNCTION IF EXISTS traceo_kemaskini_status_pengguna(uuid, text);
DROP FUNCTION IF EXISTS traceo_kemaskini_status_pengguna(uuid, text, jsonb);

CREATE OR REPLACE FUNCTION traceo_kemaskini_status_pengguna(
  p_id uuid,
  p_status text,
  p_butiran jsonb DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_role user_role := get_current_user_role();
  v_old_status user_status;
  v_nama text;
  v_perubahan jsonb := '{}'::jsonb;
BEGIN
  IF v_role IS NULL OR v_role NOT IN ('admin', 'superadmin') THEN
    RAISE EXCEPTION 'Access denied: admin or superadmin required';
  END IF;

  SELECT status, nama INTO v_old_status, v_nama FROM users WHERE id = p_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pengguna tidak dijumpai';
  END IF;

  UPDATE users SET status = p_status::user_status WHERE id = p_id;

  IF v_old_status::text IS DISTINCT FROM p_status THEN
    v_perubahan := jsonb_build_object('status', jsonb_build_object('dari', v_old_status, 'ke', p_status));
  END IF;

  INSERT INTO log_audit (user_id, tindakan, entiti_jenis, entiti_id, butiran)
  VALUES (
    get_current_user_id(),
    'kemaskini_status_pengguna',
    'user',
    p_id,
    COALESCE(p_butiran, '{}'::jsonb)
    || jsonb_build_object(
      'nama', v_nama,
      'status_lama', v_old_status,
      'status_baharu', p_status,
      'perubahan', v_perubahan
    )
  );
END;
$$;

GRANT EXECUTE ON FUNCTION traceo_kemaskini_status_pengguna(uuid, text, jsonb) TO authenticated;


-- ─── 3. traceo_kemaskini_peranan dengan diff ─────────────────────────────────

DROP FUNCTION IF EXISTS traceo_kemaskini_peranan(uuid, text);
DROP FUNCTION IF EXISTS traceo_kemaskini_peranan(uuid, text, jsonb);

CREATE OR REPLACE FUNCTION traceo_kemaskini_peranan(
  p_id uuid,
  p_peranan text,
  p_butiran jsonb DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_role user_role := get_current_user_role();
  v_old_peranan user_role;
  v_nama text;
  v_perubahan jsonb := '{}'::jsonb;
BEGIN
  IF v_role IS NULL OR v_role NOT IN ('admin', 'superadmin') THEN
    RAISE EXCEPTION 'Access denied: admin or superadmin required';
  END IF;

  SELECT peranan, nama INTO v_old_peranan, v_nama FROM users WHERE id = p_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pengguna tidak dijumpai';
  END IF;

  UPDATE users SET peranan = p_peranan::user_role WHERE id = p_id;

  IF v_old_peranan::text IS DISTINCT FROM p_peranan THEN
    v_perubahan := jsonb_build_object('peranan', jsonb_build_object('dari', v_old_peranan, 'ke', p_peranan));
  END IF;

  INSERT INTO log_audit (user_id, tindakan, entiti_jenis, entiti_id, butiran)
  VALUES (
    get_current_user_id(),
    'kemaskini_peranan',
    'user',
    p_id,
    COALESCE(p_butiran, '{}'::jsonb)
    || jsonb_build_object(
      'nama', v_nama,
      'peranan_lama', v_old_peranan,
      'peranan_baharu', p_peranan,
      'perubahan', v_perubahan
    )
  );
END;
$$;

GRANT EXECUTE ON FUNCTION traceo_kemaskini_peranan(uuid, text, jsonb) TO authenticated;


-- ─── 4. Kebenaran 'tukar_kata_laluan' dalam traceo_audit & RLS Policy ──────────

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
      'tambah_bayaran', 'padam_bayaran',
      'tambah_perbelanjaan', 'padam_perbelanjaan',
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
    'tambah_bayaran', 'padam_bayaran',
    'tambah_perbelanjaan', 'padam_perbelanjaan',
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
