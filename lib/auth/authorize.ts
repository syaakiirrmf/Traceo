import 'server-only'

import { checkFeatureAccess } from '@/lib/auth/access-control'
import { hasPermission, type Permission } from '@/lib/auth/permissions'
import type { FeatureKey, UserRole } from '@/types'

// ─── Kebenaran server-side yang menghormati override superadmin ─────────────
// `hasPermission()` hanya membaca matriks peranan statik. Superadmin boleh
// menetapkan override per pengguna dalam `feature_access` (panel Superadmin →
// Features); semua server action & API route mesti melalui fungsi ini supaya
// override itu benar-benar berkuat kuasa (sekat atau benarkan).
//
// RLS di DB kekal sempadan muktamad: override "benarkan" tidak memberi akses
// melebihi apa yang polisi DB benarkan untuk peranan tersebut.

// Kunci yang wujud dalam panel Superadmin (FeatureKey).
const FEATURE_KEYS = new Set<string>([
  'tambah_fasiliti',
  'edit_fasiliti',
  'padam_fasiliti',
  'tambah_susulan',
  'lihat_susulan',
  'edit_susulan',
  'padam_susulan',
  'jana_kronologi',
  'eksport_excel',
  'eksport_ringkasan',
  'lihat_audit_log',
  'urus_pengguna',
  'lihat_dashboard',
  'lihat_assistant',
  'lihat_fasiliti',
  'lihat_tanah_jv',
  'lihat_summary',
] satisfies FeatureKey[])

// Kebenaran dalaman yang dikawal oleh satu FeatureKey dalam panel.
const FEATURE_ALIASES: Partial<Record<string, FeatureKey>> = {
  edit_susulan_sendiri: 'edit_susulan',
}

export function featureKeyFor(permission: Permission): FeatureKey | null {
  const p = permission as string
  if (FEATURE_KEYS.has(p)) return p as FeatureKey
  return FEATURE_ALIASES[p] ?? null
}

export async function isAllowed(
  user: { id: string; peranan: string },
  permission: Permission
): Promise<boolean> {
  const role = user.peranan as UserRole
  const feature = featureKeyFor(permission)
  if (feature) return checkFeatureAccess(user.id, role, feature)
  return hasPermission(role, permission)
}
