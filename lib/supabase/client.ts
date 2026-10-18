'use client'

import { createBrowserClient } from '@supabase/ssr'
import {
  readDocumentCookies,
  serializeSessionCookie,
} from '@/lib/supabase/session-cookie'

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      // Tulis balik auth cookies sebagai session cookie (tanpa Max-Age/
      // Expires) supaya tutup-browser = logout. Penting: auto-refresh
      // token di browser menulis cookie semula — tanpa ini ia akan
      // jadi persistent balik (default @supabase/ssr: maxAge 400 hari).
      cookies: {
        getAll() {
          return readDocumentCookies()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            document.cookie = serializeSessionCookie(
              name,
              value,
              options as unknown as Record<string, unknown>
            )
          })
        },
      },
    }
  )
}
