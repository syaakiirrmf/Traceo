'use client'

import dynamic from 'next/dynamic'

// ─── Lazy chart wrappers ─────────────────────────────────────────────────────
// recharts (~100–150 kB gz) dipisahkan dari bundle dashboard utama supaya
// first-paint ringan — dimuat hanya bila bahagian carta menghampiri viewport
// (pokoknya selepas KPI). Prop types diwarisi automatik dari modul asal.
// `ssr: false` juga mengelakkan hydration mismatch pada ResponsiveContainer
// (yang memerlukan ukuran viewport client).

function ChartsSkeleton() {
  return (
    <div className="grid gap-4" aria-hidden="true">
      <div className="h-64 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] animate-pulse" />
      <div className="h-56 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] animate-pulse" />
    </div>
  )
}

function TrendSkeleton() {
  return (
    <div
      className="h-56 rounded-[2px] border border-[var(--color-border)] bg-[var(--color-surface)] animate-pulse"
      aria-hidden="true"
    />
  )
}

export const DashboardChartsLazy = dynamic(
  () => import('./DashboardCharts').then((m) => m.DashboardCharts),
  { loading: () => <ChartsSkeleton />, ssr: false }
)

export const MonthlyTrendChartLazy = dynamic(
  () => import('./DashboardCharts').then((m) => m.MonthlyTrendChart),
  { loading: () => <TrendSkeleton />, ssr: false }
)
