-- Recipient breakdown stays on the facility, under its existing RLS and atomic RPCs.
BEGIN;
ALTER TABLE public.fasiliti ADD COLUMN IF NOT EXISTS penerima_dividen jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE OR REPLACE FUNCTION public.traceo_validate_penerima_dividen()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  p jsonb;
  monthly numeric := 0;
  total numeric := 0;
  common_months integer;
  mixed boolean := false;
  m integer;
  amount numeric;
  override_total numeric;
BEGIN
  IF jsonb_typeof(NEW.penerima_dividen) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Recipients must be an array';
  END IF;
  IF jsonb_array_length(NEW.penerima_dividen) > 100 THEN
    RAISE EXCEPTION 'Maximum 100 recipients';
  END IF;
  IF NEW.kategori = 'jv_tanah' AND jsonb_array_length(NEW.penerima_dividen) > 0 THEN
    RAISE EXCEPTION 'Monthly recipients are only available for company JV and individual loans';
  END IF;
  FOR p IN SELECT value FROM jsonb_array_elements(NEW.penerima_dividen) LOOP
    IF jsonb_typeof(p) IS DISTINCT FROM 'object'
      OR jsonb_typeof(p->'nama') IS DISTINCT FROM 'string'
      OR length(btrim(p->>'nama')) NOT BETWEEN 1 AND 200
      OR jsonb_typeof(p->'bulanan') IS DISTINCT FROM 'number'
      OR jsonb_typeof(p->'bulan') IS DISTINCT FROM 'number' THEN
      RAISE EXCEPTION 'Invalid recipient name, amount or period';
    END IF;
    amount := (p->>'bulanan')::numeric;
    IF amount < 0 OR amount > 999999999999 OR amount <> round(amount, 2)
      OR (p->>'bulan')::numeric <> trunc((p->>'bulan')::numeric)
      OR (p->>'bulan')::numeric NOT BETWEEN 1 AND 120 THEN
      RAISE EXCEPTION 'Invalid recipient amount or period';
    END IF;
    m := (p->>'bulan')::integer;
    IF p ? 'jumlah_override' AND jsonb_typeof(p->'jumlah_override') NOT IN ('null', 'number') THEN
      RAISE EXCEPTION 'Invalid recipient total';
    END IF;
    override_total := (p->>'jumlah_override')::numeric;
    IF override_total < 0 OR override_total > 999999999999 OR override_total <> round(override_total, 2) THEN
      RAISE EXCEPTION 'Invalid recipient total';
    END IF;
    monthly := monthly + amount;
    total := total + COALESCE(override_total, amount * m);
    IF common_months IS NULL THEN common_months := m;
    ELSIF common_months <> m THEN mixed := true;
    END IF;
  END LOOP;
  IF jsonb_array_length(NEW.penerima_dividen) > 0 THEN
    NEW.dividen_bulanan := monthly;
    NEW.jumlah_dividen_tempoh := total;
    NEW.tempoh_dividen_bulan := CASE WHEN mixed THEN NULL ELSE common_months END;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS validate_penerima_dividen ON public.fasiliti;
CREATE TRIGGER validate_penerima_dividen BEFORE INSERT OR UPDATE ON public.fasiliti
FOR EACH ROW EXECUTE FUNCTION public.traceo_validate_penerima_dividen();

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

COMMIT;
