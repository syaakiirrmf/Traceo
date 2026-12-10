import type { SupabaseClient } from '@supabase/supabase-js'
import type { UserRole } from '@/types'
import { ilikeOrFilter } from '@/lib/search'

export interface AiUserContext {
  userId: string
  role: UserRole
}

export interface AiToolArgs {
  search?: string
  kategori?: string
  status?: string
  limit?: number
  fasiliti_id?: string
}

// ─── Permissions ──────────────────────────────────────────────────────────────

function canViewAll(role: UserRole): boolean {
  return ['admin', 'pengurus', 'viewer'].includes(role)
}

async function resolveVisibleFasilitiIds(
  supabase: SupabaseClient,
  ctx: AiUserContext
): Promise<string[] | null> {
  if (canViewAll(ctx.role)) return null
  const { data } = await supabase
    .from('fasiliti_pegawai')
    .select('fasiliti_id')
    .eq('user_id', ctx.userId)
  return (data ?? []).map((r) => r.fasiliti_id as string)
}

async function assertFasilitiAccess(
  supabase: SupabaseClient,
  ctx: AiUserContext,
  fasilitiId: string
): Promise<boolean> {
  if (canViewAll(ctx.role)) return true
  const { data } = await supabase
    .from('fasiliti_pegawai')
    .select('fasiliti_id')
    .eq('user_id', ctx.userId)
    .eq('fasiliti_id', fasilitiId)
    .maybeSingle()
  return !!data
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function safeNumber(v: unknown): number {
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? n : 0
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Accept either a UUID or a reference code (e.g. "JV-007") and return the UUID.
 * If the input is not a UUID, look it up in the fasiliti table by kod_rujukan.
 */
async function resolveFasilitiId(supabase: SupabaseClient, input: string): Promise<string | null> {
  if (UUID_RE.test(input)) return input

  const { data } = await supabase
    .from('fasiliti')
    .select('id')
    .eq('kod_rujukan', input)
    .maybeSingle()

  return data?.id ?? null
}

// ─── Tools ────────────────────────────────────────────────────────────────────

/**
 * Summary of financing facilities — status, arrears, category.
 * Filtered by user role (pegawai_susulan only sees their own assignments).
 */
export async function getFasilitiSummary(
  supabase: SupabaseClient,
  ctx: AiUserContext,
  args: AiToolArgs
): Promise<object> {
  const visibleIds = await resolveVisibleFasilitiIds(supabase, ctx)
  const limit = Math.min(Math.max(args.limit ?? 20, 1), 50)

  let query = supabase
    .from('fasiliti')
    .select(
      'id, kod_rujukan, kategori, nama_peminjam, pembiaya_modal, jumlah_pembiayaan, jumlah_tunggakan_semasa, status_fasiliti, tarikh_mula, tarikh_tamat'
    )

  if (visibleIds !== null) {
    if (visibleIds.length === 0) {
      return { fasiliti: [], jumlah: 0, mesej: 'No facilities are assigned to you.' }
    }
    query = query.in('id', visibleIds)
  }

  if (args.kategori) query = query.eq('kategori', args.kategori)
  if (args.status) query = query.eq('status_fasiliti', args.status)
  const searchFilter = ilikeOrFilter(
    ['nama_peminjam', 'pembiaya_modal', 'kod_rujukan'],
    typeof args.search === 'string' ? args.search : null
  )
  if (searchFilter) query = query.or(searchFilter)

  const { data, error } = await query.order('dicipta_pada', { ascending: false }).limit(limit)

  if (error) return { error: error.message }

  const fasiliti = (data ?? []).map((f) => ({
    id: f.id,
    kod_rujukan: f.kod_rujukan,
    kategori: f.kategori,
    nama_peminjam: f.nama_peminjam,
    pembiaya_modal: f.pembiaya_modal,
    jumlah_pembiayaan: safeNumber(f.jumlah_pembiayaan),
    jumlah_tunggakan_semasa: safeNumber(f.jumlah_tunggakan_semasa),
    status: f.status_fasiliti,
    tarikh_mula: f.tarikh_mula,
    tarikh_tamat: f.tarikh_tamat,
  }))

  return { fasiliti, jumlah: fasiliti.length }
}

/**
 * List of the latest follow-ups for a facility.
 */
export async function getSusulanTerkini(
  supabase: SupabaseClient,
  ctx: AiUserContext,
  args: AiToolArgs
): Promise<object> {
  if (!args.fasiliti_id) return { error: 'The fasiliti_id parameter is required.' }

  const fasilitiId = await resolveFasilitiId(supabase, args.fasiliti_id)
  if (!fasilitiId) return { error: 'Facility not found.' }

  const allowed = await assertFasilitiAccess(supabase, ctx, fasilitiId)
  if (!allowed) {
    return { error: 'Access denied — you are not authorized to view this facility.' }
  }

  const limit = Math.min(Math.max(args.limit ?? 10, 1), 50)

  const { data: fasiliti } = await supabase
    .from('fasiliti')
    .select('kod_rujukan, nama_peminjam, status_fasiliti')
    .eq('id', fasilitiId)
    .single()

  const { data, error } = await supabase
    .from('susulan')
    .select('id, tarikh_susulan, catatan, dicatat_oleh_user:users(nama)')
    .eq('fasiliti_id', fasilitiId)
    .order('tarikh_susulan', { ascending: false })
    .limit(limit)

  if (error) return { error: error.message }

  const susulan = (data ?? []).map((s) => ({
    id: s.id,
    tarikh_susulan: s.tarikh_susulan,
    catatan: s.catatan,
    dicatat_oleh: (s.dicatat_oleh_user as { nama?: string } | null)?.nama ?? '—',
  }))

  return {
    fasiliti: fasiliti
      ? {
          kod_rujukan: fasiliti.kod_rujukan,
          nama_peminjam: fasiliti.nama_peminjam,
          status: fasiliti.status_fasiliti,
        }
      : null,
    susulan,
    jumlah: susulan.length,
  }
}

/**
 * Generate a chronology PDF — returns a download link URL.
 * Uses the existing PDF generator (react-pdf) which is updated in real time.
 */
export async function generateKronologiPdf(
  supabase: SupabaseClient,
  ctx: AiUserContext,
  args: AiToolArgs
): Promise<object> {
  if (!args.fasiliti_id) return { error: 'The fasiliti_id parameter is required.' }

  const fasilitiId = await resolveFasilitiId(supabase, args.fasiliti_id)
  if (!fasilitiId) return { error: 'Facility not found.' }

  const allowed = await assertFasilitiAccess(supabase, ctx, fasilitiId)
  if (!allowed) {
    return { error: 'Access denied — you are not authorized to view this facility.' }
  }

  const { data: fasiliti } = await supabase
    .from('fasiliti')
    .select('kod_rujukan')
    .eq('id', fasilitiId)
    .single()

  if (!fasiliti) return { error: 'Facility not found.' }

  return {
    fasiliti_id: fasilitiId,
    kod_rujukan: fasiliti.kod_rujukan,
    url: `/api/fasiliti/${fasilitiId}/kronologi-pdf`,
    catatan: 'Open this link in a new tab to download the chronology PDF.',
  }
}

//  Dispatcher 

export async function dispatchAiTool(
  name: string,
  args: AiToolArgs,
  supabase: SupabaseClient,
  ctx: AiUserContext
): Promise<object> {
  switch (name) {
    case 'get_fasiliti_summary':
      return await getFasilitiSummary(supabase, ctx, args)
    case 'get_susulan_terkini':
      return await getSusulanTerkini(supabase, ctx, args)
    case 'generate_kronologi_pdf':
      return await generateKronologiPdf(supabase, ctx, args)
    default:
      return { error: `Function '${name}' is not recognized.` }
  }
}
