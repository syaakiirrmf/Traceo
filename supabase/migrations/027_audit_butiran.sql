-- =============================================================
-- Migration 027: Butiran kaya untuk audit trail
-- Masalah: kebanyakan action (edit/padam fasiliti/susulan/tanah,
-- bayaran, belanja, lampiran) tulis log audit TANPA butiran — admin
-- klik audit trail nampak JSON kosong, tak tahu user buat apa.
--
-- Penyelesaian:
--   1. Semua RPC audit (11 fungsi) terima `p_butiran jsonb DEFAULT NULL`
--      (backward compatible — pemanggil lama kekal sah). Baris log
--      gabung butiran pemanggil + kunci lalai sedia ada (kod_rujukan,
--      no_lot, status_kelulusan, pegawai_ids).
--   2. Whitelist traceo_audit + polisi log_audit_insert diluaskan untuk
--      tindakan peringkat-app: tambah/padam bayaran & belanja, tambah/
--      padam lampiran, kemaskini_profil. Entiti 'lampiran' dibenarkan.
-- =============================================================

-- ─── 1. FASILITI (disalin dari 025 + p_butiran) ───────────────────────────
-- NOTA: DROP dahulu (bukan OR REPLACE) — tambah parameter mencipta overload
-- baharu, bukan gantian. GRANT semula selepas cipta (selaras 019/021).

DROP FUNCTION IF EXISTS traceo_tambah_fasiliti(jsonb, uuid[]);
CREATE FUNCTION traceo_tambah_fasiliti(
  p_payload jsonb,
  p_pegawai_ids uuid[] DEFAULT NULL,
  p_butiran jsonb DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_role user_role := get_current_user_role();
  v_id uuid;
  v_kod text;
BEGIN
  IF v_role IS NULL OR v_role NOT IN ('admin', 'pengurus') THEN
    RAISE EXCEPTION 'Access denied: admin or pengurus required';
  END IF;

  v_kod := next_kod_rujukan((p_payload->>'kategori')::fasiliti_kategori);

  INSERT INTO fasiliti (
    kod_rujukan, kategori, pembiaya_modal, nama_peminjam, jumlah_pembiayaan,
    tarikh_mula, tarikh_tamat, ringkasan_cagaran, nilai_cagaran, jumlah_tunggakan_semasa,
    status_fasiliti, catatan_am, dicipta_oleh,
    kadar_dividen, perkongsian_keuntungan, tunggakan_dividen, caj_lewat, bayaran_tambahan,
    penama_aset, status_pindahmilik, nama_kontraktor, harga_jualan, tahun_projek,
    cara_selesai,
    jumlah_waive_md, sebab_waive_md, waive_md_oleh, waive_md_pada
  ) VALUES (
    v_kod,
    (p_payload->>'kategori')::fasiliti_kategori,
    p_payload->>'pembiaya_modal',
    p_payload->>'nama_peminjam',
    COALESCE((p_payload->>'jumlah_pembiayaan')::numeric, 0),
    (p_payload->>'tarikh_mula')::date,
    NULLIF(p_payload->>'tarikh_tamat', '')::date,
    COALESCE(p_payload->>'ringkasan_cagaran', ''),
    NULLIF(p_payload->>'nilai_cagaran', '')::numeric,
    COALESCE((p_payload->>'jumlah_tunggakan_semasa')::numeric, 0),
    COALESCE((p_payload->>'status_fasiliti')::fasiliti_status, 'aktif'),
    NULLIF(p_payload->>'catatan_am', ''),
    get_current_user_id(),
    NULLIF(p_payload->>'kadar_dividen', ''),
    COALESCE((p_payload->>'perkongsian_keuntungan')::numeric, 0),
    COALESCE((p_payload->>'tunggakan_dividen')::numeric, 0),
    COALESCE((p_payload->>'caj_lewat')::numeric, 0),
    COALESCE((p_payload->>'bayaran_tambahan')::numeric, 0),
    NULLIF(p_payload->>'penama_aset', ''),
    NULLIF(p_payload->>'status_pindahmilik', ''),
    NULLIF(p_payload->>'nama_kontraktor', ''),
    NULLIF(p_payload->>'harga_jualan', '')::numeric,
    NULLIF(p_payload->>'tahun_projek', '')::integer,
    NULLIF(p_payload->>'cara_selesai', ''),
    COALESCE((p_payload->>'jumlah_waive_md')::numeric, 0),
    NULLIF(p_payload->>'sebab_waive_md', ''),
    NULLIF(p_payload->>'waive_md_oleh', '')::uuid,
    NULLIF(p_payload->>'waive_md_pada', '')::timestamptz
  ) RETURNING id INTO v_id;

  IF p_pegawai_ids IS NOT NULL AND cardinality(p_pegawai_ids) > 0 THEN
    INSERT INTO fasiliti_pegawai (fasiliti_id, user_id)
    SELECT v_id, unnest(p_pegawai_ids);
  END IF;

  INSERT INTO log_audit (user_id, tindakan, entiti_jenis, entiti_id, butiran)
  VALUES (get_current_user_id(), 'cipta_fasiliti', 'fasiliti', v_id,
          COALESCE(p_butiran, '{}'::jsonb) || jsonb_build_object('kod_rujukan', v_kod));

  RETURN v_id;
END;
$$;

DROP FUNCTION IF EXISTS traceo_edit_fasiliti(uuid, jsonb);
CREATE FUNCTION traceo_edit_fasiliti(
  p_id uuid,
  p_payload jsonb,
  p_butiran jsonb DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_role user_role := get_current_user_role();
BEGIN
  IF v_role IS NULL OR v_role NOT IN ('admin', 'pengurus') THEN
    RAISE EXCEPTION 'Access denied: admin or pengurus required';
  END IF;

  UPDATE fasiliti SET
    kategori             = (p_payload->>'kategori')::fasiliti_kategori,
    pembiaya_modal       = p_payload->>'pembiaya_modal',
    nama_peminjam        = p_payload->>'nama_peminjam',
    jumlah_pembiayaan    = COALESCE((p_payload->>'jumlah_pembiayaan')::numeric, 0),
    tarikh_mula          = (p_payload->>'tarikh_mula')::date,
    tarikh_tamat         = NULLIF(p_payload->>'tarikh_tamat', '')::date,
    ringkasan_cagaran    = COALESCE(p_payload->>'ringkasan_cagaran', ''),
    nilai_cagaran        = NULLIF(p_payload->>'nilai_cagaran', '')::numeric,
    jumlah_tunggakan_semasa = COALESCE((p_payload->>'jumlah_tunggakan_semasa')::numeric, 0),
    status_fasiliti      = COALESCE((p_payload->>'status_fasiliti')::fasiliti_status, status_fasiliti),
    catatan_am           = NULLIF(p_payload->>'catatan_am', ''),
    kadar_dividen        = NULLIF(p_payload->>'kadar_dividen', ''),
    perkongsian_keuntungan = COALESCE((p_payload->>'perkongsian_keuntungan')::numeric, 0),
    tunggakan_dividen    = COALESCE((p_payload->>'tunggakan_dividen')::numeric, 0),
    caj_lewat            = COALESCE((p_payload->>'caj_lewat')::numeric, 0),
    bayaran_tambahan     = COALESCE((p_payload->>'bayaran_tambahan')::numeric, 0),
    penama_aset          = NULLIF(p_payload->>'penama_aset', ''),
    status_pindahmilik   = NULLIF(p_payload->>'status_pindahmilik', ''),
    nama_kontraktor      = NULLIF(p_payload->>'nama_kontraktor', ''),
    harga_jualan         = NULLIF(p_payload->>'harga_jualan', '')::numeric,
    tahun_projek         = NULLIF(p_payload->>'tahun_projek', '')::integer,
    cara_selesai         = NULLIF(p_payload->>'cara_selesai', ''),
    jumlah_waive_md      = COALESCE((p_payload->>'jumlah_waive_md')::numeric, 0),
    sebab_waive_md       = NULLIF(p_payload->>'sebab_waive_md', ''),
    waive_md_oleh        = NULLIF(p_payload->>'waive_md_oleh', '')::uuid,
    waive_md_pada        = NULLIF(p_payload->>'waive_md_pada', '')::timestamptz
  WHERE id = p_id;

  INSERT INTO log_audit (user_id, tindakan, entiti_jenis, entiti_id, butiran)
  VALUES (get_current_user_id(), 'edit_fasiliti', 'fasiliti', p_id,
          COALESCE(p_butiran, '{}'::jsonb));
END;
$$;

DROP FUNCTION IF EXISTS traceo_padam_fasiliti(uuid);
CREATE FUNCTION traceo_padam_fasiliti(
  p_id uuid,
  p_butiran jsonb DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_role user_role := get_current_user_role();
BEGIN
  IF v_role IS NULL OR v_role <> 'admin' THEN
    RAISE EXCEPTION 'Access denied: admin required';
  END IF;

  DELETE FROM fasiliti WHERE id = p_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Fasiliti tidak dijumpai';
  END IF;

  INSERT INTO log_audit (user_id, tindakan, entiti_jenis, entiti_id, butiran)
  VALUES (get_current_user_id(), 'padam_fasiliti', 'fasiliti', p_id,
          COALESCE(p_butiran, '{}'::jsonb));
END;
$$;

DROP FUNCTION IF EXISTS traceo_kemaskini_pegawai(uuid, uuid[]);
CREATE FUNCTION traceo_kemaskini_pegawai(
  p_fasiliti_id uuid,
  p_pegawai_ids uuid[] DEFAULT NULL,
  p_butiran jsonb DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_role user_role := get_current_user_role();
BEGIN
  IF v_role IS NULL OR v_role NOT IN ('admin', 'pengurus') THEN
    RAISE EXCEPTION 'Access denied: admin or pengurus required';
  END IF;

  DELETE FROM fasiliti_pegawai WHERE fasiliti_id = p_fasiliti_id;

  IF p_pegawai_ids IS NOT NULL AND cardinality(p_pegawai_ids) > 0 THEN
    INSERT INTO fasiliti_pegawai (fasiliti_id, user_id)
    SELECT p_fasiliti_id, unnest(p_pegawai_ids);
  END IF;

  INSERT INTO log_audit (user_id, tindakan, entiti_jenis, entiti_id, butiran)
  VALUES (get_current_user_id(), 'kemaskini_pegawai', 'fasiliti', p_fasiliti_id,
          COALESCE(p_butiran, '{}'::jsonb)
          || jsonb_build_object('pegawai_ids', to_jsonb(p_pegawai_ids)));
END;
$$;

-- ─── 2. SUSULAN (disalin dari 007 + p_butiran) ─────────────────────────────

DROP FUNCTION IF EXISTS traceo_tambah_susulan(uuid, uuid, uuid, date, text, jsonb);
CREATE FUNCTION traceo_tambah_susulan(
  p_id uuid,
  p_fasiliti_id uuid,
  p_tanah_id uuid,
  p_tarikh_susulan date,
  p_catatan text,
  p_lampiran jsonb DEFAULT '[]'::jsonb,
  p_butiran jsonb DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  INSERT INTO susulan (id, fasiliti_id, tanah_id, tarikh_susulan, catatan, dicatat_oleh)
  VALUES (p_id, p_fasiliti_id, p_tanah_id, p_tarikh_susulan, p_catatan, get_current_user_id());

  IF jsonb_typeof(p_lampiran) = 'array' AND jsonb_array_length(p_lampiran) > 0 THEN
    INSERT INTO lampiran (susulan_id, url_fail, jenis_fail, nama_asal)
    SELECT p_id,
           l->>'url_fail',
           COALESCE((l->>'jenis_fail')::lampiran_jenis, 'imej'),
           l->>'nama_asal'
    FROM jsonb_array_elements(p_lampiran) AS l;
  END IF;

  INSERT INTO log_audit (user_id, tindakan, entiti_jenis, entiti_id, butiran)
  VALUES (get_current_user_id(), 'cipta_susulan', 'susulan', p_id,
          COALESCE(p_butiran, '{}'::jsonb));
END;
$$;

DROP FUNCTION IF EXISTS traceo_edit_susulan(uuid, date, text);
CREATE FUNCTION traceo_edit_susulan(
  p_id uuid,
  p_tarikh_susulan date,
  p_catatan text,
  p_butiran jsonb DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  UPDATE susulan SET tarikh_susulan = p_tarikh_susulan, catatan = p_catatan
  WHERE id = p_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Susulan tidak dijumpai atau tiada kebenaran';
  END IF;

  INSERT INTO log_audit (user_id, tindakan, entiti_jenis, entiti_id, butiran)
  VALUES (get_current_user_id(), 'edit_susulan', 'susulan', p_id,
          COALESCE(p_butiran, '{}'::jsonb));
END;
$$;

DROP FUNCTION IF EXISTS traceo_padam_susulan(uuid);
CREATE FUNCTION traceo_padam_susulan(
  p_id uuid,
  p_butiran jsonb DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_urls jsonb;
BEGIN
  SELECT COALESCE(jsonb_agg(url_fail), '[]'::jsonb) INTO v_urls
  FROM lampiran WHERE susulan_id = p_id;

  DELETE FROM susulan WHERE id = p_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Susulan tidak dijumpai atau tiada kebenaran';
  END IF;

  INSERT INTO log_audit (user_id, tindakan, entiti_jenis, entiti_id, butiran)
  VALUES (get_current_user_id(), 'padam_susulan', 'susulan', p_id,
          COALESCE(p_butiran, '{}'::jsonb));

  RETURN v_urls;
END;
$$;

-- ─── 3. TANAH JV (disalin dari 007 + p_butiran) ────────────────────────────

DROP FUNCTION IF EXISTS traceo_tambah_tanah_jv(jsonb);
CREATE FUNCTION traceo_tambah_tanah_jv(
  p_payload jsonb,
  p_butiran jsonb DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_role user_role := get_current_user_role();
  v_id uuid;
BEGIN
  IF v_role IS NULL OR v_role NOT IN ('admin', 'pengurus') THEN
    RAISE EXCEPTION 'Access denied: admin or pengurus required';
  END IF;

  INSERT INTO tanah_jv (
    negeri, daerah, bandar_mukim, tempat, no_lot, tarikh_daftar, no_hak_milik,
    luas_meter_persegi, anggaran_nilaian, catatan, dicipta_oleh
  ) VALUES (
    p_payload->>'negeri',
    p_payload->>'daerah',
    p_payload->>'bandar_mukim',
    p_payload->>'tempat',
    p_payload->>'no_lot',
    NULLIF(p_payload->>'tarikh_daftar', '')::date,
    NULLIF(p_payload->>'no_hak_milik', ''),
    NULLIF(p_payload->>'luas_meter_persegi', '')::numeric,
    NULLIF(p_payload->>'anggaran_nilaian', '')::numeric,
    NULLIF(p_payload->>'catatan', ''),
    get_current_user_id()
  ) RETURNING id INTO v_id;

  INSERT INTO log_audit (user_id, tindakan, entiti_jenis, entiti_id, butiran)
  VALUES (get_current_user_id(), 'cipta_tanah_jv', 'tanah_jv', v_id,
          COALESCE(p_butiran, '{}'::jsonb)
          || jsonb_build_object('no_lot', p_payload->>'no_lot'));

  RETURN v_id;
END;
$$;

DROP FUNCTION IF EXISTS traceo_edit_tanah_jv(uuid, jsonb);
CREATE FUNCTION traceo_edit_tanah_jv(
  p_id uuid,
  p_payload jsonb,
  p_butiran jsonb DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_role user_role := get_current_user_role();
BEGIN
  IF v_role IS NULL OR v_role NOT IN ('admin', 'pengurus') THEN
    RAISE EXCEPTION 'Access denied: admin or pengurus required';
  END IF;

  UPDATE tanah_jv SET
    negeri             = p_payload->>'negeri',
    daerah             = p_payload->>'daerah',
    bandar_mukim       = p_payload->>'bandar_mukim',
    tempat             = p_payload->>'tempat',
    no_lot             = p_payload->>'no_lot',
    tarikh_daftar      = NULLIF(p_payload->>'tarikh_daftar', '')::date,
    no_hak_milik       = NULLIF(p_payload->>'no_hak_milik', ''),
    luas_meter_persegi = NULLIF(p_payload->>'luas_meter_persegi', '')::numeric,
    anggaran_nilaian   = NULLIF(p_payload->>'anggaran_nilaian', '')::numeric,
    catatan            = NULLIF(p_payload->>'catatan', '')
  WHERE id = p_id;

  INSERT INTO log_audit (user_id, tindakan, entiti_jenis, entiti_id, butiran)
  VALUES (get_current_user_id(), 'edit_tanah_jv', 'tanah_jv', p_id,
          COALESCE(p_butiran, '{}'::jsonb));
END;
$$;

DROP FUNCTION IF EXISTS traceo_padam_tanah_jv(uuid);
CREATE FUNCTION traceo_padam_tanah_jv(
  p_id uuid,
  p_butiran jsonb DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_role user_role := get_current_user_role();
BEGIN
  IF v_role IS NULL OR v_role <> 'admin' THEN
    RAISE EXCEPTION 'Access denied: admin required';
  END IF;

  DELETE FROM tanah_jv WHERE id = p_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tanah JV tidak dijumpai';
  END IF;

  INSERT INTO log_audit (user_id, tindakan, entiti_jenis, entiti_id, butiran)
  VALUES (get_current_user_id(), 'padam_tanah_jv', 'tanah_jv', p_id,
          COALESCE(p_butiran, '{}'::jsonb));
END;
$$;

-- ─── 4. LULUS SUSULAN (disalin dari 023 + p_butiran) ───────────────────────

DROP FUNCTION IF EXISTS traceo_lulus_susulan(uuid, text);
CREATE FUNCTION traceo_lulus_susulan(
  p_id uuid,
  p_kelulusan text,
  p_butiran jsonb DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_role user_role := get_current_user_role();
BEGIN
  IF v_role IS NULL OR v_role NOT IN ('admin', 'pengurus') THEN
    RAISE EXCEPTION 'Access denied: admin or pengurus required';
  END IF;

  IF p_kelulusan NOT IN ('diluluskan', 'ditolak') THEN
    RAISE EXCEPTION 'Invalid approval status';
  END IF;

  UPDATE susulan SET
    status_kelulusan = p_kelulusan::susulan_kelulusan,
    diluluskan_oleh = get_current_user_id(),
    diluluskan_pada = NOW()
  WHERE id = p_id
    AND status_kelulusan = 'menunggu';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Susulan tidak dijumpai, tiada kebenaran, atau telah diputuskan (keputusan adalah muktamad)';
  END IF;

  INSERT INTO log_audit (user_id, tindakan, entiti_jenis, entiti_id, butiran)
  VALUES (get_current_user_id(), 'lulus_susulan', 'susulan', p_id,
          COALESCE(p_butiran, '{}'::jsonb)
          || jsonb_build_object('status_kelulusan', p_kelulusan));
END;
$$;

-- ─── 5. Luaskan whitelist audit peringkat-app ─────────────────────────────
-- Tindakan baharu: bayaran & belanja (tiada audit sebelum ini), lampiran,
-- kemaskini_profil. Entiti 'lampiran' dibenarkan.

DROP POLICY IF EXISTS "log_audit_insert" ON public.log_audit;
DROP POLICY IF EXISTS log_audit_insert ON public.log_audit;
CREATE POLICY "log_audit_insert"
  ON public.log_audit FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT get_current_user_id())
    AND tindakan IN (
      'cipta_fasiliti', 'edit_fasiliti', 'padam_fasiliti', 'kemaskini_pegawai',
      'cipta_susulan', 'edit_susulan', 'padam_susulan', 'lulus_susulan',
      'cipta_tanah_jv', 'edit_tanah_jv', 'padam_tanah_jv',
      'cipta_pengguna', 'kemaskini_pengguna', 'kemaskini_status_pengguna',
      'kemaskini_peranan', 'kemaskini_profil',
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
    'kemaskini_profil'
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

-- ─── 6. GRANT semula fungsi yang di-DROP+CREATE (selaras 019/021) ──────────
-- DROP memadam grant lama; tanpa ini panggilan RPC gagal permission denied.
GRANT EXECUTE ON FUNCTION traceo_tambah_fasiliti(jsonb, uuid[], jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION traceo_edit_fasiliti(uuid, jsonb, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION traceo_padam_fasiliti(uuid, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION traceo_kemaskini_pegawai(uuid, uuid[], jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION traceo_tambah_susulan(uuid, uuid, uuid, date, text, jsonb, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION traceo_edit_susulan(uuid, date, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION traceo_padam_susulan(uuid, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION traceo_tambah_tanah_jv(jsonb, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION traceo_edit_tanah_jv(uuid, jsonb, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION traceo_padam_tanah_jv(uuid, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION traceo_lulus_susulan(uuid, text, jsonb) TO authenticated;
