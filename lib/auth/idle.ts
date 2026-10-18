/**
 * Auto-logout selepas 2 jam TIADA aktiviti (sliding idle timeout).
 *
 * Cara ia berfungsi:
 * - Setiap request yang melepasi auth (proxy.ts) akan baca cookie
 *   `traceo_last_active` (timestamp ms). Kalau `now - last > IDLE_TIMEOUT_MS`,
 *   sesi dimatikan (signOut) + redirect /login?reason=idle (atau 401 untuk API).
 * - Kalau masih aktif, cookie ditulis semula dengan `now` — jadi sebarang
 *   aktiviti (semak facility, navigasi, panggil API, heartbeat client)
 *   akan reset timer 2 jam tersebut.
 * - Fail ini sengaja tanpa dependency supaya boleh diimport dari
 *   proxy.ts (edge) dan route handlers (nodejs).
 */

export const IDLE_COOKIE_NAME = 'traceo_last_active'

/** 2 jam dalam milisaat */
export const IDLE_TIMEOUT_MS = 2 * 60 * 60 * 1000

/** maxAge cookie (saat) — sama dengan timeout, diperbaharui setiap request */
export const IDLE_COOKIE_MAX_AGE = 2 * 60 * 60

export function isIdleExpired(lastActiveRaw: string | undefined, now = Date.now()): boolean {
  if (!lastActiveRaw) return false // tiada rekod lagi (sesi lama) — mula kira dari sekarang
  const last = Number.parseInt(lastActiveRaw, 10)
  if (Number.isNaN(last)) return false
  return now - last > IDLE_TIMEOUT_MS
}

export function idleCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: IDLE_COOKIE_MAX_AGE,
    secure: process.env.NODE_ENV === 'production',
  }
}
