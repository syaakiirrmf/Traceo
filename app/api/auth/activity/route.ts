import { NextResponse } from 'next/server'
import { requireApiUser } from '@/lib/auth/api'

export const runtime = 'nodejs'

/**
 * Heartbeat aktiviti untuk IdleLogoutGuard (client).
 * Setiap request authenticated yang sampai ke sini sudah refresh cookie
 * `traceo_last_active` di proxy.ts — route ini cumaesahkan sesi masih hidup
 * supaya client tahu bila ia telah di-logout di tab lain / server-side.
 */
export async function POST() {
  const authed = await requireApiUser()
  if (authed.error) return authed.error
  return NextResponse.json({ ok: true })
}
