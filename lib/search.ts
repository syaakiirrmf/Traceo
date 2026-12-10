// ─── Carian teks untuk filter PostgREST `.or()` ─────────────────────────────
// Input pengguna (atau AI) tidak boleh dimasukkan terus ke `.or()`: koma dan
// kurungan ialah sintaks penapis PostgREST, jadi "Sdn Bhd (M)" menghasilkan
// ralat 400 dan koma boleh menyuntik syarat tambahan. Nilai dibalut dalam
// petikan berganda (PostgREST menerima koma/kurungan di dalamnya); aksara
// yang masih bermakna di dalam petikan (" dan \) serta wildcard LIKE
// (% _ *) dibuang.

const MAX_SEARCH_LENGTH = 100

export function sanitizeSearch(raw: string | null | undefined, max = MAX_SEARCH_LENGTH): string {
  return (raw ?? '')
    .replace(/[%_*"\\]/g, ' ')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
    .trim()
}

/**
 * Bina penapis `col1.ilike."%term%",col2.ilike."%term%"` untuk `.or()`.
 * Pulangkan undefined bila tiada istilah carian selepas dibersihkan.
 */
export function ilikeOrFilter(
  columns: readonly string[],
  raw: string | null | undefined
): string | undefined {
  const term = sanitizeSearch(raw)
  if (!term || columns.length === 0) return undefined
  const value = `"%${term}%"`
  return columns.map((c) => `${c}.ilike.${value}`).join(',')
}
