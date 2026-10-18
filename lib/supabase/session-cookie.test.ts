import { describe, expect, it } from 'vitest'
import { serializeSessionCookie, toSessionCookieOptions } from './session-cookie'

describe('toSessionCookieOptions', () => {
  it('strips future maxAge/expires (session cookie)', () => {
    const out = toSessionCookieOptions({
      path: '/',
      sameSite: 'lax',
      maxAge: 400 * 24 * 60 * 60,
      expires: new Date(Date.now() + 100000).toUTCString(),
    })
    expect(out).toEqual({ path: '/', sameSite: 'lax' })
  })

  it('preserves deletion semantics (maxAge 0 / past expires)', () => {
    const out = toSessionCookieOptions({ path: '/', maxAge: 0 })
    expect(out.maxAge).toBe(0)
    const past = new Date(Date.now() - 100000).toUTCString()
    expect(toSessionCookieOptions({ expires: past }).expires).toBe(past)
  })

  it('handles missing options', () => {
    expect(toSessionCookieOptions()).toEqual({})
    expect(toSessionCookieOptions(null)).toEqual({})
  })
})

describe('serializeSessionCookie', () => {
  it('emits no Max-Age/Expires attributes', () => {
    const s = serializeSessionCookie('sb-x-auth-token', 'abc', {
      path: '/',
      sameSite: 'lax',
      maxAge: 34560000,
    })
    expect(s).toBe('sb-x-auth-token=abc; Path=/; SameSite=Lax')
    expect(s).not.toMatch(/max-age|expires/i)
  })
})
