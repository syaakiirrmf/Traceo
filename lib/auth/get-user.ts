import 'server-only'

import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import type { User } from '@/types'

export interface SessionUser {
  authUserId: string
  userProfile: User
}

/**
 * Sesi request-semasa: auth.getClaims() (verifikasi JWT lokal, tanpa
 * roundtrip ke Supabase Auth) + profil users, di-cache dengan React cache()
 * supaya layout + page + generateMetadata yang berkongsi satu request hanya
 * mencetus 1x set query.
 *
 * Pulangkan null bila tiada sesi/profil — caller yang putuskan redirect
 * (jangan redirect di sini: cache() akan cache lentingan redirect).
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const authUserId = data?.claims?.sub
  if (!authUserId) return null

  const { data: userProfile } = await supabase
    .from('users')
    .select('id, nama, emel, peranan, status')
    .eq('auth_id', authUserId)
    .single()
  if (!userProfile) return null

  return { authUserId, userProfile: userProfile as User }
})
