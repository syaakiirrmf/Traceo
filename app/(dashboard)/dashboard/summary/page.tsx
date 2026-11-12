import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { formatCurrency } from '@/lib/utils'
import { effectiveArrears } from '@/lib/arrears'
import { PageAccessGuard } from '@/components/ui/PageAccessGuard'
import { getSessionUser } from '@/lib/auth/get-user'
import type { Metadata } from 'next'
import type { UserRole } from '@/types'

export const metadata: Metadata = { title: 'Summary — JV' }
export const revalidate = 30

export default async function SummaryIndexPage() {
  const supabase = await createClient()

  const session = await getSessionUser()
  if (!session) redirect('/login')
  const userProfile = session.userProfile

  // Fetch counts & totals in parallel
  const [{ data: jv1Data }, { data: jv2Data }, { data: jv3Data }, { data: tanahData }] =
    await Promise.all([
      supabase
        .from('fasiliti')
        .select('id, jumlah_pembiayaan, jumlah_tunggakan_semasa, jumlah_waive_md, status_fasiliti')
        .eq('kategori', 'jv_syarikat'),
      supabase
        .from('fasiliti')
        .select('id, jumlah_pembiayaan, jumlah_tunggakan_semasa, jumlah_waive_md, status_fasiliti')
        .eq('kategori', 'jv_tanah'),
      supabase
        .from('fasiliti')
        .select('id, jumlah_pembiayaan, jumlah_tunggakan_semasa, jumlah_waive_md, status_fasiliti')
        .eq('kategori', 'pinjaman_individu'),
      supabase.from('tanah_jv').select('id, anggaran_nilaian, luas_meter_persegi'),
    ])

  const jv1 = jv1Data ?? []
  const jv2 = jv2Data ?? []
  const jv3 = jv3Data ?? []
  const tanah = tanahData ?? []

  const sum = (arr: Array<Record<string, unknown>>, key: string) =>
    arr.reduce((s, r) => s + (Number(r[key]) || 0), 0)
  // Balances already include payments; completed facilities contribute zero.
  const sumArrears = (
    arr: Array<{ status_fasiliti?: string | null; jumlah_tunggakan_semasa?: number | null; jumlah_waive_md?: number | null }>
  ) => arr.reduce((s, r) => s + effectiveArrears(r), 0)

  const cards = [
    {
      href: '/dashboard/summary/jv1',
      title: 'Summary JV 1',
      category: 'Company Joint Venture',
      description: 'Capital financing, profit dividends, arrears & company asset collateral',
      count: jv1.length,
      hasArrears: sumArrears(jv1) > 0,
      stats: [
        { label: 'Total Financing', value: formatCurrency(sum(jv1, 'jumlah_pembiayaan')) },
        {
          label: 'Total Arrears',
          value: formatCurrency(sumArrears(jv1)),
          isArrears: sumArrears(jv1) > 0,
        },
      ],
    },
    {
      href: '/dashboard/summary/jv2',
      title: 'Land JV',
      category: 'Land Joint Venture',
      description: 'Contractor capital financing, profit sharing & property information',
      count: jv2.length,
      hasArrears: sumArrears(jv2) > 0,
      stats: [
        { label: 'Total Financing', value: formatCurrency(sum(jv2, 'jumlah_pembiayaan')) },
        {
          label: 'Total Arrears',
          value: formatCurrency(sumArrears(jv2)),
          isArrears: sumArrears(jv2) > 0,
        },
      ],
    },
    {
      href: '/dashboard/summary/tanah-md',
      title: 'Tanah MD (JV)',
      category: 'Land Registration',
      description: 'Land title, title information, area & collateral asset value',
      count: tanah.length,
      hasArrears: false,
      stats: [
        { label: 'Total Land Lots', value: tanah.length + ' lots' },
        { label: 'Total Collateral Value', value: formatCurrency(sum(tanah, 'anggaran_nilaian')) },
      ],
    },
    {
      href: '/dashboard/summary/jv3',
      title: 'Personal Loan',
      category: 'Individual Loan',
      description: 'Individual financing, profit sharing & collateral (A + B - Paid Payment)',
      count: jv3.length,
      hasArrears: sumArrears(jv3) > 0,
      stats: [
        { label: 'Total Financing', value: formatCurrency(sum(jv3, 'jumlah_pembiayaan')) },
        {
          label: 'Total Arrears',
          value: formatCurrency(sumArrears(jv3)),
          isArrears: sumArrears(jv3) > 0,
        },
      ],
    },
  ]

  const totalTunggakanKeseluruhan = sumArrears(jv1) + sumArrears(jv2) + sumArrears(jv3)

  return (
    <PageAccessGuard
      userId={userProfile.id}
      role={userProfile.peranan as UserRole}
      pagePath="/dashboard/summary"
      featureName="Summary JV"
    >
      <div className="space-y-8 max-w-5xl">
        {/* Page Header */}
        <div className="border-b border-[var(--color-border)] pb-4">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--color-brand)]">
              Registry Summary Folio
            </span>
          </div>
          <h1 className="text-2xl font-cinzel tracking-wider text-[var(--color-text-primary)] mt-1">
            JV &amp; Land Financing Summary
          </h1>
          <p className="text-xs text-[var(--color-text-secondary)] mt-1">
            Select a registry category to inspect official ledgers and filed records.
          </p>
        </div>

        {/* Registry Folio Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {cards.map((card) => (
            <Link
              key={card.href}
              href={card.href}
              className={`group bg-[var(--color-surface)] rounded-[2px] border p-5 shadow-xs transition-all flex flex-col justify-between gap-4 no-underline ${
                card.hasArrears
                  ? 'border-[var(--color-brand)]/40 bg-[var(--color-brand-subtle)]/30 hover:border-[var(--color-brand)]'
                  : 'border-[var(--color-border)] hover:border-[var(--color-text-primary)]'
              }`}
            >
              {/* Top row: category label & count */}
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-tertiary)]">
                  {card.category}
                </span>
                <span className="text-xs font-mono font-bold text-[var(--color-brand)] bg-[var(--color-brand-subtle)] px-2.5 py-0.5 rounded-[2px] border border-[var(--color-brand-muted)]">
                  {card.count} records
                </span>
              </div>

              {/* Title & description */}
              <div className="space-y-1">
                <h2 className="text-base font-cinzel font-semibold tracking-wide text-[var(--color-text-primary)] group-hover:text-[var(--color-brand)] transition-colors flex items-center justify-between">
                  <span>{card.title}</span>
                  <ArrowRight
                    size={15}
                    className="text-[var(--color-text-tertiary)] group-hover:text-[var(--color-brand)] group-hover:translate-x-1 transition-all"
                  />
                </h2>
                <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">{card.description}</p>
              </div>

              {/* Minimal Stat Band */}
              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-[var(--color-border)] text-xs">
                {card.stats.map((s) => (
                  <div key={s.label} className="min-w-0">
                    <p className="text-[10px] uppercase font-semibold tracking-wider text-[var(--color-text-tertiary)] truncate">
                      {s.label}
                    </p>
                    <p
                      className={`font-semibold tabular-nums truncate text-sm mt-0.5 ${s.isArrears ? 'text-[var(--color-brand)]' : 'text-[var(--color-text-primary)]'}`}
                      title={s.value}
                    >
                      {s.value}
                    </p>
                  </div>
                ))}
              </div>
            </Link>
          ))}
        </div>

        {/* Aggregate Strip */}
        <div className="bg-[var(--color-surface)] rounded-[2px] border border-[var(--color-border)] p-5 shadow-xs">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--color-text-tertiary)] mb-3">
            System-Wide Aggregate Record
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)] truncate">
                Total Facilities
              </p>
              <p className="font-mono font-bold text-[var(--color-text-primary)] truncate">
                {jv1.length + jv2.length + jv3.length} Records
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)] truncate">
                Total Financing
              </p>
              <p
                className="font-mono font-bold tabular-nums text-[var(--color-text-primary)] truncate"
                title={formatCurrency(
                  sum(jv1, 'jumlah_pembiayaan') +
                    sum(jv2, 'jumlah_pembiayaan') +
                    sum(jv3, 'jumlah_pembiayaan')
                )}
              >
                {formatCurrency(
                  sum(jv1, 'jumlah_pembiayaan') +
                    sum(jv2, 'jumlah_pembiayaan') +
                    sum(jv3, 'jumlah_pembiayaan')
                )}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)] truncate">
                Total Arrears
              </p>
              <p
                className={`font-mono font-bold tabular-nums truncate ${totalTunggakanKeseluruhan > 0 ? 'text-[var(--color-brand)]' : 'text-[var(--color-text-primary)]'}`}
                title={formatCurrency(totalTunggakanKeseluruhan)}
              >
                {formatCurrency(totalTunggakanKeseluruhan)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-[var(--color-text-tertiary)] truncate">
                Collateral Value (Land)
              </p>
              <p
                className="font-mono font-bold tabular-nums text-[var(--color-text-primary)] truncate"
                title={formatCurrency(sum(tanah, 'anggaran_nilaian'))}
              >
                {formatCurrency(sum(tanah, 'anggaran_nilaian'))}
              </p>
            </div>
          </div>
        </div>
      </div>
    </PageAccessGuard>
  )
}
