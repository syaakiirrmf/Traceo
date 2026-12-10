import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import { cacheGet, cacheSetInBackground, cacheDelByPrefix } from '@/lib/cache'
import { hasPermission, PAGE_PERMISSIONS } from './permissions'
import { redirect } from 'next/navigation'
import type { UserRole, FeatureKey, PageKey } from '@/types'

// 10 minit: override akses jarang berubah, dan setiap perubahan oleh
// superadmin sudah membuang cache melalui invalidateUserAccessCache().
// Peranan termasuk dalam key, jadi tukar peranan = key baharu.
const ACCESS_TTL_SECONDS = 600

/**
 * Check if a user (by their users.id) has access to a feature.
 * Superadmin always returns true without hitting the DB.
 *
 * Di-cache per request (React cache) — halaman sering menyemak feature/page
 * yang sama beberapa kali (guard + page + layout) dan setiap semakan ialah
 * satu roundtrip DB.
 */
export const checkFeatureAccess = cache(
  async (userId: string, role: UserRole, feature: FeatureKey): Promise<boolean> => {
    if (role === 'superadmin') return true

    const cacheKey = `access:${userId}:feature:${role}:${feature}`
    const cached = await cacheGet<boolean>(cacheKey)
    if (cached !== null) return cached

    const supabase = await createClient()

    const { data: override } = await supabase
      .from('feature_access')
      .select('is_allowed')
      .eq('user_id', userId)
      .eq('feature_key', feature)
      .maybeSingle()

    // If there's an explicit override, use it
    const allowed =
      override !== null && override !== undefined
        ? override.is_allowed
        : hasPermission(role, feature)

    cacheSetInBackground(cacheKey, allowed, ACCESS_TTL_SECONDS)
    return allowed
  }
)

/**
 * Check if a user has access to a page path.
 * Superadmin always returns true without hitting the DB.
 */
export const checkPageAccess = cache(
  async (userId: string, role: UserRole, pagePath: PageKey): Promise<boolean> => {
    if (role === 'superadmin') return true

    const cacheKey = `access:${userId}:page:${role}:${pagePath}`
    const cached = await cacheGet<boolean>(cacheKey)
    if (cached !== null) return cached

    const supabase = await createClient()

    const { data: override } = await supabase
      .from('page_access')
      .select('is_allowed')
      .eq('user_id', userId)
      .eq('page_path', pagePath)
      .maybeSingle()

    let allowed: boolean
    if (override !== null && override !== undefined) {
      // If there's an explicit override, use it
      allowed = override.is_allowed
    } else {
      // Otherwise fall back to the static page→permission matrix.
      // Unmapped pages default to DENY — never allow by default.
      const permission = PAGE_PERMISSIONS[pagePath]
      allowed = permission ? hasPermission(role, permission) : false
    }

    cacheSetInBackground(cacheKey, allowed, ACCESS_TTL_SECONDS)
    return allowed
  }
)

/**
 * Buang cache akses pengguna selepas superadmin menukar override page/feature.
 * Tanpa ini, perubahan akses hanya berkuat kuasa selepas TTL (10 minit).
 */
export async function invalidateUserAccessCache(userId: string): Promise<void> {
  await cacheDelByPrefix(`access:${userId}:`)
}

/**
 * Server-side page guard: redirects to `fallbackPath` when the user is not
 * allowed to view the page. Call this BEFORE fetching page data so nothing
 * sensitive is even queried. Mirrors the strict superadmin/page.tsx pattern.
 */
export async function assertPageAccess(
  userId: string,
  role: UserRole,
  pagePath: PageKey,
  fallbackPath = '/dashboard'
): Promise<void> {
  const allowed = await checkPageAccess(userId, role, pagePath)
  if (!allowed) redirect(fallbackPath)
}

/**
 * Fetch all feature + page overrides for a given user (for superadmin panel).
 */
export async function getUserAccessOverrides(userId: string) {
  const supabase = await createClient()

  const [{ data: features }, { data: pages }] = await Promise.all([
    supabase
      .from('feature_access')
      .select('feature_key, is_allowed')
      .eq('user_id', userId),
    supabase
      .from('page_access')
      .select('page_path, is_allowed')
      .eq('user_id', userId),
  ])

  return {
    features: features ?? [],
    pages: pages ?? [],
  }
}
