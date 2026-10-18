'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { IDLE_TIMEOUT_MS } from '@/lib/auth/idle'

const STORAGE_KEY = 'traceo_last_active'
/** Hantar heartbeat ke server selebih-lebihnya setiap 5 minit aktiviti */
const HEARTBEAT_THROTTLE_MS = 5 * 60 * 1000
/** Tulis localStorage selebih-lebihnya setiap 10 saat (elak spam IO) */
const PERSIST_THROTTLE_MS = 10 * 1000
/** Mula beri amaran 5 minit sebelum auto-logout */
const WARNING_MS = 5 * 60 * 1000
/** Semak baki masa setiap 30 saat */
const CHECK_INTERVAL_MS = 30 * 1000

const ACTIVITY_EVENTS = [
  'mousemove',
  'mousedown',
  'keydown',
  'scroll',
  'touchstart',
  'click',
] as const

function readStored(): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    const n = raw ? Number.parseInt(raw, 10) : Number.NaN
    return Number.isNaN(n) ? Date.now() : n
  } catch {
    return Date.now()
  }
}

export function IdleLogoutGuard() {
  const router = useRouter()
  const lastActiveRef = useRef<number>(0)
  const lastPersistRef = useRef<number>(0)
  const lastHeartbeatRef = useRef<number>(0)
  const loggedOutRef = useRef(false)
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null)

  const doLogout = useCallback(async () => {
    if (loggedOutRef.current) return
    loggedOutRef.current = true
    try {
      const supabase = createClient()
      await supabase.auth.signOut()
    } catch {
      // abaikan — tetap paksa ke login
    }
    router.push('/login?reason=idle')
    router.refresh()
  }, [router])

  const pingServer = useCallback(
    async (force = false) => {
      const now = Date.now()
      if (!force && now - lastHeartbeatRef.current < HEARTBEAT_THROTTLE_MS) return
      lastHeartbeatRef.current = now
      try {
        const res = await fetch('/api/auth/activity', { method: 'POST' })
        // 401 = server sudah tamatkan sesi idle → ikut logout sekarang
        if (res.status === 401) await doLogout()
      } catch {
        // offline/rangkaian gagal — jangan logout; semak semula tick seterusnya
      }
    },
    [doLogout]
  )

  const markActive = useCallback(() => {
    if (loggedOutRef.current) return
    const now = Date.now()
    lastActiveRef.current = now
    // Hilangkan amaran sebaik ada aktiviti
    setSecondsLeft((prev) => (prev !== null ? null : prev))
    if (now - lastPersistRef.current >= PERSIST_THROTTLE_MS) {
      lastPersistRef.current = now
      try {
        window.localStorage.setItem(STORAGE_KEY, String(now))
      } catch {
        // abaikan
      }
    }
    void pingServer()
  }, [pingServer])

  // Init + listener aktiviti + sync antara tab
  useEffect(() => {
    const now = Date.now()
    lastActiveRef.current = readStored()
    // Muat halaman = aktiviti (navigasi semak facility dsb.)
    // — tapi jangan undur timer tab lain yang lebih baru.
    if (lastActiveRef.current < now - PERSIST_THROTTLE_MS) {
      lastActiveRef.current = now
      try {
        window.localStorage.setItem(STORAGE_KEY, String(now))
      } catch {
        // abaikan
      }
    }
    lastPersistRef.current = Date.now()

    for (const evt of ACTIVITY_EVENTS) {
      window.addEventListener(evt, markActive, { passive: true })
    }
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return
      const n = Number.parseInt(e.newValue, 10)
      if (!Number.isNaN(n)) {
        lastActiveRef.current = n
        setSecondsLeft(null)
      }
    }
    window.addEventListener('storage', onStorage)
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        lastActiveRef.current = readStored()
      }
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      for (const evt of ACTIVITY_EVENTS) {
        window.removeEventListener(evt, markActive)
      }
      window.removeEventListener('storage', onStorage)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [markActive])

  // Tick semakan
  useEffect(() => {
    const tick = () => {
      if (loggedOutRef.current) return
      const remaining = lastActiveRef.current + IDLE_TIMEOUT_MS - Date.now()
      if (remaining <= 0) {
        void doLogout()
      } else if (remaining <= WARNING_MS) {
        setSecondsLeft(Math.ceil(remaining / 1000))
      } else {
        setSecondsLeft((prev) => (prev !== null ? null : prev))
      }
    }
    tick()
    const id = window.setInterval(tick, CHECK_INTERVAL_MS)
    return () => window.clearInterval(id)
  }, [doLogout])

  const stayLoggedIn = useCallback(() => {
    const now = Date.now()
    lastActiveRef.current = now
    lastPersistRef.current = now
    try {
      window.localStorage.setItem(STORAGE_KEY, String(now))
    } catch {
      // abaikan
    }
    setSecondsLeft(null)
    void pingServer(true)
  }, [pingServer])

  if (secondsLeft === null) return null

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0')
  const ss = String(secondsLeft % 60).padStart(2, '0')

  return (
    <div
      role="alert"
      className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:max-w-sm z-[100] rounded-2xl border border-amber-300 bg-amber-50 p-4 shadow-xl"
    >
      <p className="text-sm font-semibold text-amber-900">
        You&apos;ll be logged out soon due to inactivity
      </p>
      <p className="mt-1 text-sm text-amber-800 tabular-nums">
        Auto logout in {mm}:{ss}. Any activity resets the 2-hour timer.
      </p>
      <button
        type="button"
        onClick={stayLoggedIn}
        className="mt-3 w-full h-10 rounded-xl bg-amber-600 text-white text-sm font-bold hover:bg-amber-700 active:scale-[0.98] transition-all"
      >
        Stay logged in
      </button>
    </div>
  )
}
