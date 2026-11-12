-- Apply after 033 and deploy the matching application changes.
BEGIN;

-- Preserve previous stored balances for reconciliation; no client access.
CREATE TABLE IF NOT EXISTS public.fasiliti_balance_before_034 AS
SELECT id, jumlah_tunggakan_semasa, now() AS captured_at FROM public.fasiliti;
ALTER TABLE public.fasiliti_balance_before_034 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fasiliti_balance_before_034 FROM PUBLIC, anon, authenticated;
ALTER TABLE public.fasiliti ADD COLUMN IF NOT EXISTS jumlah_bayaran numeric(15,2) NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.traceo_calculate_facility_balance()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE paid numeric; profit numeric;
BEGIN
  SELECT coalesce(sum(jumlah), 0) INTO paid FROM public.bayaran WHERE fasiliti_id = NEW.id;
  profit := CASE WHEN NEW.kategori = 'jv_tanah' THEN coalesce(NEW.perkongsian_keuntungan, 0)
    ELSE coalesce(NEW.jumlah_dividen_tempoh, 0) END;
  NEW.jumlah_bayaran := paid;
  NEW.jumlah_tunggakan_semasa := CASE WHEN NEW.status_fasiliti = 'selesai' THEN 0
    ELSE greatest(0, coalesce(NEW.jumlah_pembiayaan, 0) + profit - paid) END;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.traceo_calculate_facility_balance() FROM PUBLIC, anon, authenticated;
-- Runs after validate_penerima_dividen, so recipient totals are available.
DROP TRIGGER IF EXISTS zz_calculate_facility_balance ON public.fasiliti;
CREATE TRIGGER zz_calculate_facility_balance BEFORE INSERT OR UPDATE ON public.fasiliti
FOR EACH ROW EXECUTE FUNCTION public.traceo_calculate_facility_balance();

CREATE OR REPLACE FUNCTION public.traceo_lock_payment_facility()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    PERFORM id FROM public.fasiliti WHERE id IN (OLD.fasiliti_id, NEW.fasiliti_id) ORDER BY id FOR UPDATE;
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM id FROM public.fasiliti WHERE id = OLD.fasiliti_id FOR UPDATE;
  ELSE
    PERFORM id FROM public.fasiliti WHERE id = NEW.fasiliti_id FOR UPDATE;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.traceo_lock_payment_facility() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS lock_payment_facility ON public.bayaran;
CREATE TRIGGER lock_payment_facility BEFORE INSERT OR UPDATE OR DELETE ON public.bayaran
FOR EACH ROW EXECUTE FUNCTION public.traceo_lock_payment_facility();

CREATE OR REPLACE FUNCTION public.traceo_refresh_payment_balance()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    UPDATE public.fasiliti SET jumlah_tunggakan_semasa = jumlah_tunggakan_semasa WHERE id = OLD.fasiliti_id;
  END IF;
  IF TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND NEW.fasiliti_id IS DISTINCT FROM OLD.fasiliti_id) THEN
    UPDATE public.fasiliti SET jumlah_tunggakan_semasa = jumlah_tunggakan_semasa WHERE id = NEW.fasiliti_id;
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.traceo_refresh_payment_balance() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS refresh_payment_balance ON public.bayaran;
CREATE TRIGGER refresh_payment_balance AFTER INSERT OR UPDATE OR DELETE ON public.bayaran
FOR EACH ROW EXECUTE FUNCTION public.traceo_refresh_payment_balance();

-- Rebuild from source amounts and payment history, never from the previous balance.
UPDATE public.fasiliti SET jumlah_tunggakan_semasa = jumlah_tunggakan_semasa;

CREATE OR REPLACE FUNCTION public.dashboard_metrics(p_kategori text DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH filtered AS (
    SELECT *
    FROM public.fasiliti
    WHERE p_kategori IS NULL OR kategori::text = p_kategori
  ),
  base AS (
    SELECT
      f.*,
      CASE
        WHEN f.status_fasiliti = 'selesai' THEN 0::numeric
        ELSE greatest(
          0::numeric,
          f.jumlah_tunggakan_semasa
        )
      END AS effective_arrears
    FROM filtered f
  ),
  totals AS (
    SELECT
      coalesce(sum(jumlah_pembiayaan), 0) AS pembiayaan,
      coalesce(sum(effective_arrears), 0) AS tunggakan,
      count(*)::int AS jumlah
    FROM base
  ),
  status_counts AS (
    SELECT status_fasiliti::text AS status, count(*)::int AS count
    FROM base
    GROUP BY status_fasiliti
  ),
  status_by_kategori AS (
    SELECT
      kategori::text AS kategori,
      count(*) FILTER (WHERE status_fasiliti = 'aktif')::int AS aktif,
      count(*) FILTER (WHERE status_fasiliti = 'tertunggak')::int AS tertunggak,
      count(*) FILTER (WHERE status_fasiliti = 'tindakan_guaman')::int AS tindakan_guaman,
      count(*) FILTER (WHERE status_fasiliti = 'selesai')::int AS selesai
    FROM base
    GROUP BY kategori
  ),
  categories AS (
    SELECT
      kategori::text AS kategori,
      count(*)::int AS count,
      coalesce(sum(jumlah_pembiayaan), 0) AS pembiayaan,
      coalesce(sum(effective_arrears), 0) AS tunggakan
    FROM base
    GROUP BY kategori
  ),
  overdue AS (
    SELECT
      id,
      kod_rujukan,
      nama_peminjam,
      pembiaya_modal,
      jumlah_pembiayaan,
      kategori::text AS kategori,
      jumlah_tunggakan_semasa,
      jumlah_waive_md,
      status_fasiliti::text AS status_fasiliti,
      effective_arrears
    FROM base
    WHERE status_fasiliti IN ('tertunggak', 'tindakan_guaman')
    ORDER BY effective_arrears DESC, kod_rujukan
    LIMIT 5
  ),
  financiers AS (
    SELECT
      coalesce(nullif(trim(pembiaya_modal), ''), 'Not Specified') AS nama,
      count(*)::int AS count,
      coalesce(sum(jumlah_pembiayaan), 0) AS pembiayaan,
      coalesce(sum(effective_arrears), 0) AS tunggakan
    FROM base
    GROUP BY 1
    ORDER BY pembiayaan DESC
    LIMIT 5
  ),
  months AS (
    SELECT generate_series(
      date_trunc('month', now()) - interval '11 months',
      date_trunc('month', now()),
      interval '1 month'
    ) AS month_start
  ),
  monthly AS (
    SELECT
      m.month_start,
      count(b.id)::int AS count,
      coalesce(sum(b.jumlah_pembiayaan), 0) AS pembiayaan,
      coalesce(sum(b.effective_arrears), 0) AS tunggakan
    FROM months m
    LEFT JOIN base b
      ON date_trunc('month', b.dicipta_pada) = m.month_start
    GROUP BY m.month_start
  ),
  land AS (
    SELECT coalesce(sum(anggaran_nilaian), 0) AS cagaran
    FROM public.tanah_jv
  )
  SELECT jsonb_build_object(
    'totals', (SELECT to_jsonb(t) FROM totals t),
    'statusCounts', (
      SELECT coalesce(jsonb_object_agg(status, count), '{}'::jsonb)
      FROM status_counts
    ),
    'statusByKategori', (
      SELECT coalesce(
        jsonb_agg(to_jsonb(s) ORDER BY s.kategori),
        '[]'::jsonb
      )
      FROM status_by_kategori s
    ),
    'categories', (
      SELECT coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.kategori), '[]'::jsonb)
      FROM categories c
    ),
    'overdue', (
      SELECT coalesce(
        jsonb_agg(to_jsonb(o) ORDER BY o.effective_arrears DESC, o.kod_rujukan),
        '[]'::jsonb
      )
      FROM overdue o
    ),
    'topFinanciers', (
      SELECT coalesce(jsonb_agg(to_jsonb(f) ORDER BY f.pembiayaan DESC), '[]'::jsonb)
      FROM financiers f
    ),
    'monthlyTrend', (
      SELECT coalesce(jsonb_agg(to_jsonb(m) ORDER BY m.month_start), '[]'::jsonb)
      FROM monthly m
    ),
    'totalCagaran', (SELECT cagaran FROM land)
  );
$$;

REVOKE EXECUTE ON FUNCTION public.dashboard_metrics(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dashboard_metrics(text) TO authenticated;

COMMIT;
