-- =============================================================
-- Migration 039: Pengerasan keselamatan pengguna & lampiran
--
-- 1. Sekat eskalasi ke superadmin
--    traceo_cipta_pengguna / traceo_kemaskini_pengguna /
--    traceo_kemaskini_peranan / traceo_kemaskini_status_pengguna hanya
--    menyemak pemanggil ialah admin/superadmin — admin boleh menjadikan
--    sesiapa (termasuk diri sendiri) superadmin, atau mengubah/menyahaktif
--    akaun superadmin. Kini:
--      - hanya superadmin boleh memberi peranan 'superadmin';
--      - hanya superadmin boleh mengubah akaun yang sudah superadmin.
--    Polisi RLS users_insert_admin / users_update_admin (002) juga
--    diketatkan supaya UPDATE terus melalui API tidak boleh memintas RPC.
--
-- 2. Akaun tidak_aktif hilang semua akses DB
--    get_current_user_id() / get_current_user_role() kini pulangkan NULL
--    bila status bukan 'aktif'. Semua polisi RLS dan RPC bergantung pada
--    fungsi ini, jadi token lama pengguna yang dinyahaktif tidak lagi
--    boleh membaca/menulis data melalui API Supabase. (Baca profil sendiri
--    kekal dibenarkan oleh users_select — app perlukannya untuk log keluar.)
--
-- 3. URL lampiran mesti dari Cloudinary
--    Polisi lampiran_insert membenarkan pegawai memasukkan url_fail
--    sewenang-wenangnya terus melalui API; jana DOCX kemudian fetch() URL
--    itu dari server. CHECK NOT VALID: rekod sedia ada tidak disemak,
--    semua INSERT/UPDATE baharu wajib https://res.cloudinary.com/.
--
-- 4. traceo_paut_auth (dipanggil oleh kemaskiniUser untuk akaun legasi)
--    tidak pernah ada dalam repo. Dicipta HANYA jika belum wujud supaya
--    definisi live (jika ada) tidak ditimpa.
-- =============================================================
BEGIN;

-- ─── 2. Helper: akaun tidak_aktif = tiada identiti DB ─────────────────────
CREATE OR REPLACE FUNCTION public.get_current_user_id()
RETURNS UUID
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = ''
AS $$
  SELECT id FROM public.users
  WHERE auth_id = (SELECT auth.uid()) AND status = 'aktif'
$$;

CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS user_role
LANGUAGE sql SECURITY DEFINER STABLE SET search_path = ''
AS $$
  SELECT peranan FROM public.users
  WHERE auth_id = (SELECT auth.uid()) AND status = 'aktif'
$$;

GRANT EXECUTE ON FUNCTION public.get_current_user_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_current_user_role() TO authenticated;

-- ─── 1a. RLS users: admin tidak boleh sentuh / cipta superadmin ───────────
DROP POLICY IF EXISTS "users_insert_admin" ON public.users;
CREATE POLICY "users_insert_admin"
  ON public.users FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT get_current_user_role()) = 'admin'
    AND peranan <> 'superadmin'
  );

DROP POLICY IF EXISTS "users_update_admin" ON public.users;
CREATE POLICY "users_update_admin"
  ON public.users FOR UPDATE
  TO authenticated
  USING (
    (SELECT get_current_user_role()) = 'admin'
    AND peranan <> 'superadmin'
  )
  WITH CHECK (
    (SELECT get_current_user_role()) = 'admin'
    AND peranan <> 'superadmin'
  );

-- ─── 1b. RPC pengguna dengan sekatan superadmin ───────────────────────────

CREATE OR REPLACE FUNCTION traceo_cipta_pengguna(
  p_auth_id uuid,
  p_nama text,
  p_emel text,
  p_peranan text
) RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_role user_role := get_current_user_role();
  v_id uuid;
BEGIN
  IF v_role IS NULL OR v_role NOT IN ('admin', 'superadmin') THEN
    RAISE EXCEPTION 'Access denied: admin or superadmin required';
  END IF;
  IF p_peranan = 'superadmin' AND v_role <> 'superadmin' THEN
    RAISE EXCEPTION 'Access denied: only superadmin can assign the superadmin role';
  END IF;

  INSERT INTO users (auth_id, nama, emel, peranan, status)
  VALUES (p_auth_id, p_nama, p_emel, p_peranan::user_role, 'aktif')
  RETURNING id INTO v_id;

  -- entiti_id = users.id (sebelum ini auth_id tersilap disimpan).
  INSERT INTO log_audit (user_id, tindakan, entiti_jenis, entiti_id, butiran)
  VALUES (get_current_user_id(), 'cipta_pengguna', 'user', v_id,
          jsonb_build_object('nama', p_nama, 'emel', p_emel, 'peranan', p_peranan,
                             'auth_id', p_auth_id));
END;
$$;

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

  IF v_role <> 'superadmin'
     AND (p_peranan = 'superadmin' OR v_old_user.peranan = 'superadmin') THEN
    RAISE EXCEPTION 'Access denied: only superadmin can manage superadmin accounts';
  END IF;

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
  v_old_peranan user_role;
  v_nama text;
  v_perubahan jsonb := '{}'::jsonb;
BEGIN
  IF v_role IS NULL OR v_role NOT IN ('admin', 'superadmin') THEN
    RAISE EXCEPTION 'Access denied: admin or superadmin required';
  END IF;

  SELECT status, peranan, nama INTO v_old_status, v_old_peranan, v_nama FROM users WHERE id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pengguna tidak dijumpai';
  END IF;

  IF v_old_peranan = 'superadmin' AND v_role <> 'superadmin' THEN
    RAISE EXCEPTION 'Access denied: only superadmin can manage superadmin accounts';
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

  IF v_role <> 'superadmin'
     AND (p_peranan = 'superadmin' OR v_old_peranan = 'superadmin') THEN
    RAISE EXCEPTION 'Access denied: only superadmin can manage superadmin accounts';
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

GRANT EXECUTE ON FUNCTION traceo_cipta_pengguna(uuid, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION traceo_kemaskini_pengguna(uuid, text, text, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION traceo_kemaskini_status_pengguna(uuid, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION traceo_kemaskini_peranan(uuid, text, jsonb) TO authenticated;

-- ─── 3. URL lampiran mesti Cloudinary (rekod baharu sahaja) ───────────────
ALTER TABLE public.lampiran DROP CONSTRAINT IF EXISTS lampiran_url_cloudinary_check;
ALTER TABLE public.lampiran ADD CONSTRAINT lampiran_url_cloudinary_check
  CHECK (url_fail ~ '^https://res\.cloudinary\.com/') NOT VALID;

-- ─── 4. traceo_paut_auth (cipta jika tiada) ───────────────────────────────
DO $do$
BEGIN
  IF to_regprocedure('public.traceo_paut_auth(uuid,uuid)') IS NULL THEN
    EXECUTE $fn$
      CREATE FUNCTION public.traceo_paut_auth(
        p_pengguna_id uuid,
        p_auth_id uuid
      ) RETURNS void
      LANGUAGE plpgsql
      SECURITY INVOKER
      SET search_path = public
      AS $body$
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
      $body$;
    $fn$;
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.traceo_paut_auth(uuid, uuid) TO authenticated';
  END IF;
END;
$do$;

COMMIT;
