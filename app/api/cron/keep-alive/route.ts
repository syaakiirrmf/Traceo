import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Dipanggil oleh Vercel Cron (lihat vercel.json) sekali sehari supaya projek
// Supabase pelan Free tidak di-pause selepas 7 hari tanpa aktiviti.
// Mesti query DB sebenar — ping halaman yang di-cache tidak dikira aktiviti.
// Dilindungi CRON_SECRET: Vercel hantar `Authorization: Bearer <CRON_SECRET>`.
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret || request.headers.get('authorization') !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { error } = await createAdminClient()
      .from('fasiliti')
      .select('id', { count: 'exact', head: true })
    if (error) {
      return NextResponse.json({ status: 'degraded' }, { status: 503 })
    }
  } catch {
    return NextResponse.json({ status: 'down' }, { status: 503 })
  }

  return NextResponse.json({ status: 'ok', at: new Date().toISOString() })
}
