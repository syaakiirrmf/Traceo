import { NextRequest, NextResponse } from 'next/server'
import * as Sentry from '@sentry/nextjs'
import { requireApiUser } from '@/lib/auth/api'
import { getRedis } from '@/lib/redis'
import { TAB_SEEN_TTL_SEC, tabSeenKey, tabSetKey } from '@/lib/auth/tabs'

export const runtime = 'nodejs'

/**
 * Heartbeat tab (setiap 10s dari TabLogoutGuard).
 * Daftarkan tabId dalam registry + refresh last-seen. Tidak dikira aktiviti
 * idle (proxy tidak refresh idle-cookie untuk path ini).
 * Redis down → fail-open ({ ok: true }) supaya heartbeat tidak logout user.
 */
export async function POST(request: NextRequest) {
  const authed = await requireApiUser()
  if (authed.error) return authed.error

  let tabId: string | undefined
  try {
    const body = (await request.json()) as { tabId?: unknown }
    if (typeof body?.tabId === 'string' && body.tabId.length > 0) tabId = body.tabId
  } catch {
    // badan beacon/JSON rosak — abaikan, kekal ok
  }
  if (!tabId) return NextResponse.json({ ok: true })

  try {
    const redis = getRedis()
    if (redis) {
      const now = Date.now()
      await Promise.all([
        redis.sadd(tabSetKey(authed.authId), tabId),
        redis.set(tabSeenKey(authed.authId, tabId), String(now), { ex: TAB_SEEN_TTL_SEC }),
      ])
    }
  } catch (err) {
    Sentry.captureMessage('tab_ping_redis_error', {
      level: 'warning',
      extra: { message: err instanceof Error ? err.message : String(err) },
    })
  }
  return NextResponse.json({ ok: true })
}
