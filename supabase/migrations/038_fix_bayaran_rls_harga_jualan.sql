-- =============================================================
-- Migration 038: Pembetulan harga_jualan, RLS bayaran, kaedah bayaran
--
-- 1. harga_jualan
--    Kolum ini TEXT (003) kerana data Excel berbentuk "400,000 - BUNGALOW",
--    dan borang/Zod menerima teks. Tetapi traceo_tambah_fasiliti /
--    traceo_edit_fasiliti (007 → 033) melakukan cast `::numeric`, jadi
--    sebarang nilai berteks menggagalkan simpan, tambah dan settle-via-asset.
--    Pembetulan: pastikan kolum TEXT dan buang cast dalam kedua-dua RPC
--    (disalin dari 033; hanya baris harga_jualan berubah).
--
-- 2. kaedah_bayaran_lain
--    037 asal ada typo sintaks (`IS NULL+-`). Kolum + constraint ditetapkan
--    semula di sini secara idempoten supaya DB live sentiasa betul walaupun
--    037 pernah gagal.
--
-- 3. RLS bayaran (keadaan muktamad)
--    Semua polisi sedia ada pada `bayaran` dibuang (termasuk polisi tidak
--    didokumenkan dari Dashboard) dan dicipta semula:
--      SELECT : admin/pengurus/viewer + pegawai yang ditugaskan
--      INSERT : admin/pengurus + pegawai yang ditugaskan; dicatat_oleh = diri sendiri
--      UPDATE : admin/pengurus + pegawai bagi rekod sendiri pada fasiliti tugasan
--      DELETE : admin/pengurus
--      superadmin: semua
--
-- Tiada data diubah kecuali jenis kolum harga_jualan (nilai dikekalkan sebagai teks).
-- =============================================================
BEGIN;

-- ─── 1. harga_jualan → TEXT ───────────────────────────────────────────────
ALTER TABLE public.fasiliti
  ALTER COLUMN harga_jualan TYPE text USING harga_jualan::text;

-- ─── RPC fasiliti (disalin dari 033; harga_jualan tanpa cast) ────────────

CREATE OR REPLACE FUNCTION traceo_tambah_fasiliti(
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
  IF v_role IS NULL OR v_role NOT IN ('superadmin', 'admin', 'pengurus') THEN
    RAISE EXCEPTION 'Access denied: admin or pengurus required';
  END IF;

  v_kod := next_kod_rujukan((p_payload->>'kategori')::fasiliti_kategori);

  INSERT INTO fasiliti (
    kod_rujukan, kategori, pembiaya_modal, nama_peminjam, jumlah_pembiayaan,
    tarikh_mula, tarikh_tamat, ringkasan_cagaran, nilai_cagaran, jumlah_tunggakan_semasa,
    status_fasiliti, catatan_am, dicipta_oleh,
    kadar_dividen, perkongsian_keuntungan, tunggakan_dividen, caj_lewat, bayaran_tambahan,
    penerima_dividen, dividen_bulanan, tempoh_dividen_bulan, jumlah_dividen_tempoh,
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
    COALESCE(p_payload->'penerima_dividen', '[]'::jsonb),
    COALESCE((p_payload->>'dividen_bulanan')::numeric, 0),
    NULLIF(p_payload->>'tempoh_dividen_bulan', '')::integer,
    COALESCE((p_payload->>'jumlah_dividen_tempoh')::numeric, 0),
    NULLIF(p_payload->>'penama_aset', ''),
    NULLIF(p_payload->>'status_pindahmilik', ''),
    NULLIF(p_payload->>'nama_kontraktor', ''),
    NULLIF(btrim(p_payload->>'harga_jualan'), ''),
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

-- ─── RPC: edit fasiliti (tambah 3 medan) ────────────────────────────────────

CREATE OR REPLACE FUNCTION traceo_edit_fasiliti(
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
  IF v_role IS NULL OR v_role NOT IN ('superadmin', 'admin', 'pengurus') THEN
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
    penerima_dividen     = COALESCE(p_payload->'penerima_dividen', penerima_dividen),
    dividen_bulanan      = COALESCE((p_payload->>'dividen_bulanan')::numeric, 0),
    tempoh_dividen_bulan = NULLIF(p_payload->>'tempoh_dividen_bulan', '')::integer,
    jumlah_dividen_tempoh = COALESCE((p_payload->>'jumlah_dividen_tempoh')::numeric, 0),
    penama_aset          = NULLIF(p_payload->>'penama_aset', ''),
    status_pindahmilik   = NULLIF(p_payload->>'status_pindahmilik', ''),
    nama_kontraktor      = NULLIF(p_payload->>'nama_kontraktor', ''),
    harga_jualan         = NULLIF(btrim(p_payload->>'harga_jualan'), ''),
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


-- ─── 2. kaedah bayaran (idempoten) ────────────────────────────────────────
ALTER TABLE public.bayaran ADD COLUMN IF NOT EXISTS kaedah_bayaran text;
ALTER TABLE public.bayaran ADD COLUMN IF NOT EXISTS kaedah_bayaran_lain text;

ALTER TABLE public.bayaran DROP CONSTRAINT IF EXISTS bayaran_kaedah_bayaran_check;
ALTER TABLE public.bayaran ADD CONSTRAINT bayaran_kaedah_bayaran_check
  CHECK (
    kaedah_bayaran IS NULL
    OR kaedah_bayaran IN ('internet_banking', 'tunai', 'cek', 'lain')
  );

ALTER TABLE public.bayaran DROP CONSTRAINT IF EXISTS bayaran_kaedah_bayaran_lain_check;
ALTER TABLE public.bayaran ADD CONSTRAINT bayaran_kaedah_bayaran_lain_check
  CHECK (
    kaedah_bayaran_lain IS NULL
    OR char_length(kaedah_bayaran_lain) BETWEEN 1 AND 200
  );

-- ─── 3. RLS bayaran (keadaan muktamad) ────────────────────────────────────
ALTER TABLE public.bayaran ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  pol record;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'bayaran'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.bayaran', pol.policyname);
  END LOOP;
END;
$$;

CREATE POLICY "bayaran_select"
  ON public.bayaran FOR SELECT
  TO authenticated
  USING (
    (SELECT get_current_user_role()) IN ('admin', 'pengurus', 'viewer')
    OR EXISTS (
      SELECT 1 FROM public.fasiliti_pegawai fp
      WHERE fp.fasiliti_id = bayaran.fasiliti_id
        AND fp.user_id = (SELECT get_current_user_id())
    )
  );

CREATE POLICY "bayaran_insert"
  ON public.bayaran FOR INSERT
  TO authenticated
  WITH CHECK (
    dicatat_oleh = (SELECT get_current_user_id())
    AND (
      (SELECT get_current_user_role()) IN ('admin', 'pengurus')
      OR (
        (SELECT get_current_user_role()) = 'pegawai_susulan'
        AND EXISTS (
          SELECT 1 FROM public.fasiliti_pegawai fp
          WHERE fp.fasiliti_id = bayaran.fasiliti_id
            AND fp.user_id = (SELECT get_current_user_id())
        )
      )
    )
  );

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
      AND EXISTS (
        SELECT 1 FROM public.fasiliti_pegawai fp
        WHERE fp.fasiliti_id = bayaran.fasiliti_id
          AND fp.user_id = (SELECT get_current_user_id())
      )
    )
  );

CREATE POLICY "bayaran_delete"
  ON public.bayaran FOR DELETE
  TO authenticated
  USING ((SELECT get_current_user_role()) IN ('admin', 'pengurus'));

CREATE POLICY "superadmin_bypass_bayaran"
  ON public.bayaran
  FOR ALL
  TO authenticated
  USING ((SELECT get_current_user_role()) = 'superadmin')
  WITH CHECK ((SELECT get_current_user_role()) = 'superadmin');

COMMIT;
