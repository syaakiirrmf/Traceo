'use client'

import { useCallback, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { TAB_HEARTBEAT_MS } from '@/lib/auth/tabs'

const TAB_ID_KEY = 'traceo_tab_id'

function getOrCreateTabId(): string {
  try {
    const existing = window.sessionStorage.getItem(TAB_ID_KEY)
    // sessionStorage: unik setiap tab, kekal merentas refresh —
    // duplicate-tab berkongsi ID sementara (self-heal via heartbeat < grace).
    if (existing) return existing
    const id =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.floor(Math.random() * 1e9)}`
    window.sessionStorage.setItem(TAB_ID_KEY, id)
    return id
  } catch {
    return `${Date.now()}-${Math.floor(Math.random() * 1e9)}`
  }
}

/**
 * Tutup-tab = logout (client).
 * - Daftar tab + heartbeat 10s ke /api/auth/tab-ping.
 * - pagehide → sendBeacon /api/auth/tab-close (unregister + catat masa tutup).
 * - Ping 401 (sesi ditamatkan: tab ditutup / idle) → signOut + ke login.
 */
export function TabLogoutGuard() {
  const router = useRouter()
  const tabIdRef = useRef<string>('')
  const loggedOutRef = useRef(false)

  const doLogout = useCallback(async () => {
    if (loggedOutRef.current) return
    loggedOutRef.current = true
    try {
      const supabase = createClient()
      await supabase.auth.signOut({ scope: 'local' })
    } catch {
      // abaikan — tetap paksa ke login
    }
    router.push('/login?reason=tab')
    router.refresh()
  }, [router])

  const ping = useCallback(async () => {
    if (loggedOutRef.current || !tabIdRef.current) return
    try {
      const res = await fetch('/api/auth/tab-ping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tabId: tabIdRef.current }),
      })
      if (res.status === 401) await doLogout()
    } catch {
      // offline — jangan logout; cuba lagi tick seterusnya
    }
  }, [doLogout])

  useEffect(() => {
    tabIdRef.current = getOrCreateTabId()
    void ping()
    const id = window.setInterval(ping, TAB_HEARTBEAT_MS)

    const onVisible = () => {
      if (document.visibilityState === 'visible') void ping()
    }
    document.addEventListener('visibilitychange', onVisible)

    // pagehide merangkumi tutup tab, reload, navigasi penuh — server bezakan
    // tutup vs refresh melalui grace 20s (unregister → daftar semula).
    const onPageHide = () => {
      if (!tabIdRef.current) return
      try {
        const blob = new Blob([JSON.stringify({ tabId: tabIdRef.current })], {
          type: 'application/json',
        })
        navigator.sendBeacon('/api/auth/tab-close', blob)
      } catch {
        // abaikan — sweep stale server-side jadi fallback
      }
    }
    window.addEventListener('pagehide', onPageHide)

    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('pagehide', onPageHide)
    }
  }, [ping])

  return null
}
