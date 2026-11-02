import { NextRequest, NextResponse } from 'next/server'
import * as Sentry from '@sentry/nextjs'
import { createClient } from '@/lib/supabase/server'
import { getRedis } from '@/lib/redis'
import { TAB_CLOSED_TTL_SEC, tabClosedKey, tabSeenKey, tabSetKey } from '@/lib/auth/tabs'

export const runtime = 'nodejs'

/**
 * Beacon unregister bila tab ditutup (pagehide → sendBeacon).
 * Buang tabId dari registry + catat masa tutup-terakhir. Sesi dimatikan
 * secara lazy oleh proxy bila zero tab melebihi grace (bezakan refresh).
 * Auth best-effort: tiada sesi → tiada apa dibuat (tetap 200, elak noise).
 */
export async function POST(request: NextRequest) {
  let tabId: string | undefined
  try {
    const body = (await request.json()) as { tabId?: unknown }
    if (typeof body?.tabId === 'string' && body.tabId.length > 0) tabId = body.tabId
  } catch {
    // badan beacon kosong/rosak
  }
  if (!tabId) return NextResponse.json({ ok: true })

  try {
    const supabase = await createClient()
    const { data: claimsData } = await supabase.auth.getClaims()
    const authUserId = claimsData?.claims?.sub
    if (!authUserId) return NextResponse.json({ ok: true })

    const redis = getRedis()
    if (redis) {
      await Promise.all([
        redis.srem(tabSetKey(authUserId), tabId),
        redis.del(tabSeenKey(authUserId, tabId)),
        redis.set(tabClosedKey(authUserId), String(Date.now()), { ex: TAB_CLOSED_TTL_SEC }),
      ])
    }
  } catch (err) {
    Sentry.captureMessage('tab_close_redis_error', {
      level: 'warning',
      extra: { message: err instanceof Error ? err.message : String(err) },
    })
  }
  return NextResponse.json({ ok: true })
}
