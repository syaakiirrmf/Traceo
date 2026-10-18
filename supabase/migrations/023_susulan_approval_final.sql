-- =============================================================
-- Migration 023: Make susulan approval final (no flip-flop)
-- Once a follow-up is diluluskan/ditolak it cannot be changed
-- back to the other state. Only rows still 'menunggu' may be
-- decided. This backs the UI lock + application-level guard.
-- =============================================================

CREATE OR REPLACE FUNCTION traceo_lulus_susulan(
  p_id uuid,
  p_kelulusan text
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
          jsonb_build_object('status_kelulusan', p_kelulusan));
END;
$$;
