import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import {
  IDLE_COOKIE_NAME,
  idleCookieOptions,
  isIdleExpired,
} from '@/lib/auth/idle'
import { toSessionCookieOptions } from '@/lib/supabase/session-cookie'
import {
  TAB_CHECK_LUA,
  TAB_EMPTY_GRACE_MS,
  TAB_STALE_MS,
  tabClosedKey,
  tabSetKey,
} from '@/lib/auth/tabs'

const CSP_BASE =
  "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://res.cloudinary.com https://cdn.simpleicons.org; media-src 'self' https://future.co; font-src 'self'; connect-src 'self' ws: wss: https://*.trycloudflare.com wss://*.trycloudflare.com https://ncexqufycjbzhxwbatqx.supabase.co wss://ncexqufycjbzhxwbatqx.supabase.co https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://*.upstash.io https://generativelanguage.googleapis.com https://api.resend.com https://va.vercel-scripts.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests"

// React dev (Turbopack) memerlukan eval() untuk debugging stacks — benarkan
// 'unsafe-eval' ketika development sahaja. Production build React tidak
// guna eval langsung, jadi prod kekal ketat.
const CSP_SCRIPT_SRC =
  process.env.NODE_ENV !== 'production'
    ? "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://va.vercel-scripts.com"
    : "script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com"

const SECURITY_HEADERS: Record<string, string> = {
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-DNS-Prefetch-Control': 'off',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  // CSP penuh untuk app shell (Vercel). Sentry/Upstash/Gemini/Cloudinary
  // dibenarkan (sebelum ini connect-src 'self' sahaja menyekat event client +
  // imej Cloudinary).
  'Content-Security-Policy': `${CSP_SCRIPT_SRC}; ${CSP_BASE}`,
}

function applySecurityHeaders(res: NextResponse): NextResponse {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    // Jangan timpa Set-Cookie; headers keselamatan sahaja.
    res.headers.set(name, value)
  }
  return res
}

// ─── Semakan tab-registry (tutup-tab = logout) ──────────────────────────────
// fail-OPEN: Redis tiada/down → benarkan (jangan lock semua orang keluar).
// Return: 0 = tab hidup, 1 = dibenarkan (grace/tiada bukti), 2 = sesi tamat,
//         null = tidak dapat semak (benarkan).
//
// NOTA prestasi: panggilan Upstash (+20–100ms) di-throttle — skip untuk
// prefetch router dan at most sekali setiap TAB_CHECK_THROTTLE_MS (dikesan
// melalui cookie ringan). Kesan sampingan: pengesanan tutup-tab lewat
// selewat-lewatnya throttle window — boleh diterima (idle timeout 2 jam
// adalah sempadan keselamatan sebenar).
async function checkTabSession(authUserId: string): Promise<0 | 1 | 2 | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) return null
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        'EVAL',
        TAB_CHECK_LUA,
        '2',
        tabSetKey(authUserId),
        tabClosedKey(authUserId),
        authUserId,
        String(Date.now()),
        String(TAB_STALE_MS),
        String(TAB_EMPTY_GRACE_MS),
      ]),
      signal: AbortSignal.timeout(3000),
    })
    if (!res.ok) return null
    const data = (await res.json()) as { result?: unknown }
    const v = Number(data?.result)
    return v === 0 || v === 1 || v === 2 ? v : null
  } catch {
    return null
  }
}

// Throttle semakan tab-registry: at most sekali setiap 30s setiap browser.
// Cookie ringan sahaja (timestamp) — tiada roundtrip tambahan.
const TAB_CHECK_COOKIE = 'tab-check'
const TAB_CHECK_THROTTLE_MS = 30_000

// Laluan yang tidak perlu auth langsung.
// /api/cron/* dilindungi CRON_SECRET dalam route itu sendiri (Vercel Cron
// tiada sesi login).
const PUBLIC_ROUTES = ['/', '/login', '/api/auth/login', '/api/cron/keep-alive']

// NOTA prestasi (Q1): middleware hanya semak sesi (auth.getUser untuk refresh
// cookie). Tiada select users / semak peranan di sini — RBAC penuh dibuat di
// layout + page (assertPageAccess / semak manual), yang berkongsi cache
// request yang sama. Ini buang 1-2 roundtrip DB dari setiap navigation.

export async function proxy(request: NextRequest) {
  let supabaseResponse = applySecurityHeaders(NextResponse.next({ request }))

  function withSession(response: NextResponse): NextResponse {
    // Redirects and errors must deliver the same cookie updates as a normal response.
    for (const cookie of supabaseResponse.cookies.getAll()) response.cookies.set(cookie)
    for (const name of ['cache-control', 'expires', 'pragma']) {
      const value = supabaseResponse.headers.get(name)
      if (value !== null) response.headers.set(name, value)
    }
    return applySecurityHeaders(response)
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          // Bina response BARU tetapi kekalkan security headers (bug lama: hilang).
          supabaseResponse = withSession(NextResponse.next({ request }))
          for (const [name, value] of Object.entries(headers)) {
            supabaseResponse.headers.set(name, value)
          }
          cookiesToSet.forEach(({ name, value, options }) =>
            // Tutup-browser = logout: buang maxAge/expires → session cookie.
            supabaseResponse.cookies.set(
              name,
              value,
              toSessionCookieOptions(
                options as unknown as Record<string, unknown>
              ) as typeof options
            )
          )
        },
      },
    }
  )

  // getClaims() mengesahkan JWT secara lokal (JWKS ES256 di-cache) — TIDAK
  // memanggil rangkaian ke Supabase Auth pada setiap request seperti getUser().
  // Token refresh tetap berlaku bila access token hampir luput (getSession).
  const { data: claimsData } = await supabase.auth.getClaims()
  const authUserId = claimsData?.claims?.sub ?? null

  const { pathname } = request.nextUrl

  if (PUBLIC_ROUTES.includes(pathname)) {
    if (authUserId && !pathname.startsWith('/api/')) {
      return withSession(NextResponse.redirect(new URL('/dashboard', request.url)))
    }
    return supabaseResponse
  }

  if (!authUserId) {
    // API: 401 JSON (bukan redirect HTML). Halaman: redirect login.
    if (pathname.startsWith('/api/')) {
      return withSession(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))
    }
    return withSession(NextResponse.redirect(new URL('/login', request.url)))
  }

  // ─── Idle timeout 2 jam (sliding window) ──────────────────────────────────
  // Sebarang request authenticated (navigasi semak facility, server action,
  // panggilan API) dikira aktiviti dan refresh timer — KECUALI heartbeat
  // tab-ping/tab-close (sintetik; tidak boleh extend idle user).
  // Melebihi 2 jam tanpa aktiviti → sesi dimatikan + paksa login semula.
  // scope 'local': hanya padam cookie browser ini (peranti lain kekal).
  const isTabHeartbeat =
    pathname === '/api/auth/tab-ping' || pathname === '/api/auth/tab-close'
  const lastActive = request.cookies.get(IDLE_COOKIE_NAME)?.value
  if (isIdleExpired(lastActive)) {
    await supabase.auth.signOut({ scope: 'local' })
    if (pathname.startsWith('/api/')) {
      return withSession(
        NextResponse.json(
          { error: 'Session expired due to inactivity. Please log in again.' },
          { status: 401 }
        )
      )
    }
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('reason', 'idle')
    return withSession(NextResponse.redirect(loginUrl))
  }

  // ─── Tutup-tab = logout (throttled) ─────────────────────────────────────
  // Zero tab hidup melebihi grace 20s → anggap semua tab ditutup → tamatkan
  // sesi browser ini. Refresh (~1-2s gap) kekal dibenarkan oleh grace.
  // Skip untuk prefetch + throttle 30s melalui cookie (lihat nota di atas).
  const isPrefetch = request.headers.get('Next-Router-Prefetch') === '1'
  const lastTabCheck = Number(request.cookies.get(TAB_CHECK_COOKIE)?.value || 0)
  const tabCheckDue =
    !Number.isFinite(lastTabCheck) || Date.now() - lastTabCheck > TAB_CHECK_THROTTLE_MS
  let tabStatus: 0 | 1 | 2 | null = null
  if (!isPrefetch && tabCheckDue) {
    tabStatus = await checkTabSession(authUserId)
    if (tabStatus !== null) {
      supabaseResponse.cookies.set(TAB_CHECK_COOKIE, String(Date.now()), {
        path: '/',
        sameSite: 'lax',
      })
    }
  }
  if (tabStatus === 2) {
    await supabase.auth.signOut({ scope: 'local' })
    if (pathname.startsWith('/api/')) {
      return withSession(
        NextResponse.json(
          { error: 'Session ended because the tab was closed. Please log in again.' },
          { status: 401 }
        )
      )
    }
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('reason', 'tab')
    return withSession(NextResponse.redirect(loginUrl))
  }

  // Masih aktif — tolak timer 2 jam ke hadapan (bukan untuk heartbeat).
  if (!isTabHeartbeat) {
    supabaseResponse.cookies.set(IDLE_COOKIE_NAME, String(Date.now()), idleCookieOptions())
  }
  // Migrasi: cookie auth lama (persistent, maxAge 400 hari — ditulis sebelum
  // deploy ini) ditukar kepada session cookie serta-merta, supaya
  // tutup-browser-logout berkuat kuasa tanpa tunggu token refresh.
  for (const c of request.cookies.getAll()) {
    if (c.name.startsWith('sb-') && !supabaseResponse.cookies.has(c.name)) {
      supabaseResponse.cookies.set(c.name, c.value, { path: '/', sameSite: 'lax' })
    }
  }

  // RBAC lapisan-edge yang tinggal: laluan superadmin sahaja dikekalkan di sini
  // kerana kesannya API sensitif (bukan page — page ada semak sendiri).
  // Semak tidak_aktif + peranan lain dibuat di layout/page (assertPageAccess)
  // yang berkongsi cache request — lebih murah dari query edge berasingan.
  if (pathname.startsWith('/api/health')) {
    return supabaseResponse // auth sudah disemak di atas; tidak lagi public
  }
  if (pathname.startsWith('/api/superadmin')) {
    const { data: profile } = await supabase
      .from('users')
      .select('peranan')
      .eq('auth_id', authUserId)
      .maybeSingle()
    if (!profile || (profile.peranan as string) !== 'superadmin') {
      return withSession(NextResponse.json({ error: 'Forbidden' }, { status: 403 }))
    }
    return supabaseResponse
  }

  return supabaseResponse
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
