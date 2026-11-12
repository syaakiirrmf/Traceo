import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import type { SetAllCookies } from '@supabase/ssr'
import { proxy } from '@/proxy'
import { IDLE_COOKIE_NAME } from '@/lib/auth/idle'

const mock = vi.hoisted(() => ({
  getClaims: vi.fn(), signOut: vi.fn(), profile: vi.fn(),
  setAll: undefined as SetAllCookies | undefined,
}))
vi.mock('@supabase/ssr', () => ({
  createServerClient: (_url: string, _key: string, options: { cookies: { setAll: SetAllCookies } }) => {
    mock.setAll = options.cookies.setAll
    const query = { select: () => query, eq: () => query, maybeSingle: mock.profile }
    return { auth: { getClaims: mock.getClaims, signOut: mock.signOut }, from: () => query }
  },
}))
const cacheHeaders = { 'Cache-Control': 'private, no-store', Expires: '0', Pragma: 'no-cache' }
const expired = { name: 'sb-test-auth-token.0', value: '', options: { path: '/', sameSite: 'lax' as const, maxAge: 0 } }
const refreshed = { name: 'sb-test-auth-token', value: 'new-token', options: { path: '/', sameSite: 'lax' as const, secure: true, maxAge: 3600 } }
function request(path: string, cookie = 'sb-test-auth-token.0=old-token') {
  return new NextRequest(`https://traceo.test${path}`, { headers: { cookie } })
}
function expectCookies(response: Awaited<ReturnType<typeof proxy>>) {
  expect(response.cookies.get(expired.name)).toMatchObject({ value: '', maxAge: 0, path: '/' })
  expect(response.headers.get('cache-control')).toBe('private, no-store')
  expect(response.headers.get('pragma')).toBe('no-cache')
  expect(response.headers.get('expires')).toBe('0')
  expect(response.headers.get('x-frame-options')).toBe('DENY')
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv('UPSTASH_REDIS_REST_URL', '')
  vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', '')
  mock.getClaims.mockImplementation(async () => {
    await mock.setAll!([expired], cacheHeaders)
    return { data: null, error: { code: 'refresh_token_not_found' } }
  })
  mock.signOut.mockImplementation(async () => {
    await mock.setAll!([expired], cacheHeaders)
    return { error: null }
  })
  mock.profile.mockResolvedValue({ data: { peranan: 'viewer' } })
})
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals() })

describe('proxy session cookie delivery', () => {
  it.each(['/dashboard', '/api/health', '/login'])('delivers invalid-token cleanup on %s', async path => {
    const response = await proxy(request(path))
    expectCookies(response)
    expect(response.status).toBe(path === '/dashboard' ? 307 : path.startsWith('/api/') ? 401 : 200)
    if (path === '/dashboard') expect(response.headers.get('location')).toBe('https://traceo.test/login')
  })
  it('keeps renewed cookies and cache headers on the redirect from login', async () => {
    mock.getClaims.mockImplementation(async () => {
      await mock.setAll!([expired], cacheHeaders)
      await mock.setAll!([refreshed], {})
      return { data: { claims: { sub: 'user-1' } } }
    })
    const response = await proxy(request('/login'))
    expectCookies(response)
    expect(response.headers.get('location')).toBe('https://traceo.test/dashboard')
    expect(response.cookies.get(refreshed.name)).toMatchObject({ value: 'new-token', secure: true })
    expect(response.cookies.get(refreshed.name)?.maxAge).toBeUndefined()
  })
  it.each(['/dashboard', '/api/health'])('delivers idle sign-out cookies on %s', async path => {
    mock.getClaims.mockResolvedValue({ data: { claims: { sub: 'user-1' } } })
    const response = await proxy(request(path, `${expired.name}=old; ${IDLE_COOKIE_NAME}=${Date.now() - 3 * 60 * 60 * 1000}`))
    expectCookies(response)
    expect(mock.signOut).toHaveBeenCalledWith({ scope: 'local' })
    if (path === '/dashboard') expect(response.headers.get('location')).toContain('reason=idle')
    else expect(response.status).toBe(401)
  })
  it.each(['/dashboard', '/api/health'])('delivers tab sign-out cookies on %s', async path => {
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://redis.test')
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'test-token')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ result: 2 }) }))
    mock.getClaims.mockResolvedValue({ data: { claims: { sub: 'user-1' } } })
    const response = await proxy(request(path))
    expectCookies(response)
    if (path === '/dashboard') expect(response.headers.get('location')).toContain('reason=tab')
    else expect(response.status).toBe(401)
  })
  it.each(['/dashboard', '/api/superadmin/users'])('does not resurrect deleted chunks or drop renewed-cookie attributes on %s', async path => {
    mock.getClaims.mockImplementation(async () => {
      await mock.setAll!([expired, refreshed], cacheHeaders)
      return { data: { claims: { sub: 'user-1' } } }
    })
    const response = await proxy(request(path))
    expectCookies(response)
    expect(response.cookies.get(refreshed.name)).toMatchObject({ value: 'new-token', secure: true })
    expect(response.status).toBe(path.includes('superadmin') ? 403 : 200)
  })
})
