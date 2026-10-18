/**
 * Tutup-browser = logout.
 *
 * @supabase/ssr menulis auth cookies dengan `maxAge: 400 hari` (persistent),
 * jadi session kekal walaupun browser ditutup. Helper di sini membuang
 * `maxAge`/`expires` sebelum cookie ditulis — tanpa kedua-duanya, cookie
 * menjadi *session cookie*: browser simpan dalam memori sahaja dan padam
 * sebaik browser ditutup.
 *
 * Dipakai di:
 * - proxy.ts / lib/supabase/server.ts / app/api/auth/login/route.ts
 *   (sanitize setiap Set-Cookie dari Supabase)
 * - lib/supabase/client.ts (tulis document.cookie tanpa expiry)
 */

export function toSessionCookieOptions(
  options?: Record<string, unknown> | null
): Record<string, unknown> {
  const rest: Record<string, unknown> = { ...(options ?? {}) }
  // Buang expiry masa depan sahaja → session cookie. Kekalkan pemadaman:
  // maxAge: 0 / expires lepas mesti dikekalkan supaya signOut benar-benar
  // memadam cookie (tanpanya, Set-Cookie tanpa expiry tidak memadam).
  if (typeof rest.maxAge === 'number' && rest.maxAge > 0) delete rest.maxAge
  if (rest.expires != null) {
    const t = new Date(rest.expires as string).getTime()
    if (!Number.isNaN(t) && t > Date.now()) delete rest.expires
  }
  return rest
}

/** Serialize satu cookie untuk document.cookie (browser) — tanpa Max-Age/Expires. */
export function serializeSessionCookie(
  name: string,
  value: string,
  options?: Record<string, unknown> | null
): string {
  const opts = toSessionCookieOptions(options)
  let str = `${encodeURIComponent(name)}=${encodeURIComponent(value)}`
  if (typeof opts.path === 'string' && opts.path) str += `; Path=${opts.path}`
  if (typeof opts.domain === 'string' && opts.domain) str += `; Domain=${opts.domain}`
  const sameSite = typeof opts.sameSite === 'string' ? opts.sameSite.toLowerCase() : ''
  if (sameSite === 'lax' || sameSite === 'strict' || sameSite === 'none') {
    str += `; SameSite=${sameSite.charAt(0).toUpperCase() + sameSite.slice(1)}`
  }
  if (opts.secure) str += '; Secure'
  return str
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

/** Baca semua cookies dari document.cookie (pengganti default getAll). */
export function readDocumentCookies(): { name: string; value: string }[] {
  if (typeof document === 'undefined') return []
  const raw = document.cookie
  if (!raw) return []
  const out: { name: string; value: string }[] = []
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=')
    if (idx < 0) continue
    const name = safeDecode(part.slice(0, idx).trim())
    if (!name) continue
    out.push({ name, value: safeDecode(part.slice(idx + 1).trim()) })
  }
  return out
}
