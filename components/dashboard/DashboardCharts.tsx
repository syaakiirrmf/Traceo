'use client'

import React, { useState, useMemo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowUpRight, ShieldAlert, Landmark, CheckCircle2, AlertTriangle, Info, ChartColumn, TrendingUp, Circle } from 'lucide-react'
import { effectiveArrears } from '@/lib/arrears'
import type { StatusCounts } from '@/lib/dashboard/types'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
  AreaChart,
  Area,
  Legend,
} from 'recharts'

function formatRM(val: number): string {
  return new Intl.NumberFormat('ms-MY', {
    style: 'currency',
    currency: 'MYR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(val)
}

function formatRMShort(val: number): string {
  if (val >= 1_000_000) return `RM ${(val / 1_000_000).toFixed(1)}M`
  if (val >= 1_000) return `RM ${(val / 1_000).toFixed(0)}K`
  return `RM ${val}`
}

interface CategoryData {
  name: string
  key: string
  href: string
  count: number
  pembiayaan: number
  tunggakan: number
}

interface OverdueItem {
  id: string
  kod_rujukan: string
  nama_peminjam: string
  pembiaya_modal: string
  jumlah_pembiayaan: number
  jumlah_tunggakan_semasa: number
  jumlah_waive_md?: number | null
  status_fasiliti: string
}

interface StatusData {
  label: string
  key: string
  count: number
  color: string
}

// categories prop guna kekunci ringkas jv1/jv2/jv3; padankan ke nilai kategori
// sebenar dalam DB (yang sama dipakai URL ?kategori= Facilities).
const DONUT_KAT_DB: Record<string, string> = {
  jv1: 'jv_syarikat',
  jv2: 'jv_tanah',
  jv3: 'pinjaman_individu',
}

// â”€â”€ Custom Tooltip for BarChart â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function BarTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: Array<{ name: string; value: number; color: string; dataKey: string }>
  label?: string
}) {
  if (!active || !payload?.length) return null

  const financing = payload.find((p) => p.dataKey === 'Financing')?.value ?? 0
  const arrears = payload.find((p) => p.dataKey === 'Arrears')?.value ?? 0
  const arrearsRatio = financing > 0 ? ((arrears / financing) * 100).toFixed(1) : '0'

  return (
    <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[2px]  p-3.5 text-xs min-w-[200px] ">
      <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-2 mb-2.5">
        <span className="font-bold text-[var(--color-text-primary)] font-[family-name:var(--font-archivo)] text-sm">
          {label}
        </span>
        {Number(arrearsRatio) > 0 ? (
          <span className="text-[10px] font-[family-name:var(--font-archivo)] font-bold px-2 py-0.5 rounded-[2px] bg-[#F5E6E1] text-[#B3261E]  border border-[#D6CFC2]">
            {arrearsRatio}% Arrears
          </span>
        ) : (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-[2px] bg-[#EAEDE4] text-[#526247] ">
            Healthy
          </span>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[var(--color-text-secondary)]">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#F1ECE2]" />
            Total Financing:
          </span>
          <span className="font-[family-name:var(--font-archivo)] font-bold text-[var(--color-text-primary)]">
            {formatRM(financing)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[var(--color-text-secondary)]">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#F1ECE2]" />
            Total Arrears:
          </span>
          <span
            className={`font-[family-name:var(--font-archivo)] font-bold ${
              arrears > 0 ? 'text-[#B3261E] ' : 'text-[var(--color-text-primary)]'
            }`}
          >
            {formatRM(arrears)}
          </span>
        </div>
      </div>
    </div>
  )
}

// â”€â”€ Custom Tooltip for PieChart â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function PieTooltip({
  active,
  payload,
  total,
}: {
  active?: boolean
  payload?: Array<{ name: string; value: number; payload: { color: string } }>
  total: number
}) {
  if (!active || !payload?.length) return null
  const item = payload[0]
  const pct = total > 0 ? ((item.value / total) * 100).toFixed(1) : '0'

  return (
    <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[2px]  px-3 py-2 text-xs ">
      <div className="flex items-center gap-2">
        <Circle size={10} fill={item.payload.color} color={item.payload.color} aria-hidden />
        <span className="font-semibold text-[var(--color-text-primary)]">{item.name}:</span>
        <span className="font-[family-name:var(--font-archivo)] font-bold text-[var(--color-text-primary)]">
          {item.value} records
        </span>
        <span className="text-[10px] text-[var(--color-text-tertiary)] font-[family-name:var(--font-archivo)]">({pct}%)</span>
      </div>
    </div>
  )
}

type ChartViewMode = 'all' | 'financing' | 'arrears'

export function DashboardCharts({
  categories,
  statuses,
  totalCagaran,
  overdueList,
  statusCountsByKategori,
  // Bila disediakan, semua nilai boleh diklik → buka modal lineage
  // (formula + sumber + validasi) dan bukannya navigasi terus.
  onInspect,
}: {
  categories: CategoryData[]
  statuses: StatusData[]
  totalCagaran: number
  overdueList: OverdueItem[]
  // Kiraan status per kategori, dikira server-side (RPC) — elak hantar
  // seluruh senarai fasiliti ke client.
  statusCountsByKategori: Record<string, StatusCounts>
  onInspect?: (metricKey: string) => void
}) {
  const [viewMode, setViewMode] = useState<ChartViewMode>('all')
  const [donutKategori, setDonutKategori] = useState<string>('all')
  const router = useRouter()

  // Agihan status mengikut tapisan kategori donut (label/warna/kekunci ikut
  // prop statuses supaya konsisten; kiraan datang dari agregat server-side).
  const donutStatuses = useMemo(() => {
    const dbKat = DONUT_KAT_DB[donutKategori] ?? donutKategori
    const counts = statusCountsByKategori[dbKat] ?? statusCountsByKategori.all
    return statuses.map((s) => ({
      ...s,
      count: counts?.[s.key as keyof StatusCounts] ?? 0,
    }))
  }, [statusCountsByKategori, donutKategori, statuses])

  // Drill-down: bila onInspect disediakan, klik segmen/baris buka modal
  // lineage dulu (modal ada butang "View full list"). Fallback lama:
  // navigasi terus ke senarai Facilities yang ditapis.
  function statusDrillHref(statusKey: string) {
    const sp = new URLSearchParams()
    sp.set('status', statusKey)
    if (donutKategori !== 'all') sp.set('kategori', DONUT_KAT_DB[donutKategori] ?? donutKategori)
    return `/dashboard/fasiliti?${sp.toString()}`
  }

  function goStatusDrill(statusKey: string) {
    if (onInspect) {
      onInspect(`status:${statusKey}`)
      return
    }
    router.push(statusDrillHref(statusKey))
  }

  function goCategoryDrill(catKey: string) {
    if (onInspect) {
      onInspect(`category:${catKey}`)
      return
    }
    const cat = categories.find((c) => c.key === catKey)
    if (cat) router.push(cat.href)
  }

  const totalCount = donutStatuses.reduce((s, c) => s + c.count, 0)
  const activeCount = donutStatuses.find((s) => s.key === 'aktif')?.count ?? 0
  const activePct = totalCount > 0 ? Math.round((activeCount / totalCount) * 100) : 0

  const barData = categories.map((c) => ({
    name: c.name,
    key: c.key,
    href: c.href,
    count: c.count,
    Financing: c.pembiayaan,
    Arrears: c.tunggakan,
  }))

  const STATUS_COLORS: Record<string, string> = {
    aktif: '#526247', // Emerald
    tertunggak: '#946728', // Amber
    tindakan_guaman: '#B3261E', // Rose
    selesai: '#8C8272', // Indigo
  }

  const pieData = donutStatuses
    .filter((s) => s.count > 0)
    .map((s) => ({
      name: s.label,
      key: s.key,
      value: s.count,
      color: STATUS_COLORS[s.key] ?? s.color,
    }))

  return (
    <div className="space-y-6 font-[family-name:var(--font-archivo)]">
      {/* ── Section 1: Action-Required Overdue — paling penting, di atas ── */}
      <OverdueAttentionList overdueList={overdueList} onInspect={onInspect} />

      {/* ── Section 2: Financial & Status Charts Grid ── */}
      <div className="registry-charts-grid">
        {/* Chart 1: BarChart â€” Financing & Arrears */}
        <div className="bg-[var(--color-surface)] rounded-[2px] border border-[var(--color-border)] p-5 sm:p-6  flex flex-col justify-between space-y-5">
          {/* Header & View Mode Switcher */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <ChartColumn size={17} strokeWidth={1.5} aria-hidden />
                <h2 className="text-base font-[family-name:var(--font-archivo)] font-bold text-[var(--color-text-primary)]">
                  Portfolio Capital &amp; Risk Distribution
                </h2>
              </div>
              <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
                Comparison of committed capital financing vs outstanding arrears
              </p>
            </div>

            {/* View Mode Toggle Pills */}
            <div className="flex items-center bg-[var(--color-surface-raised)] border border-[var(--color-border)] p-1 rounded-[2px] gap-1 shrink-0 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setViewMode('all')}
                className={`px-2.5 py-1 rounded-[2px] text-[11px] font-semibold transition-all ${
                  viewMode === 'all'
                    ? 'bg-[var(--color-surface)] text-[var(--color-text-primary)]  border border-[var(--color-border)]'
                    : 'text-[var(--color-text-tertiary)] hover:text-[var(--color-text-secondary)]'
                }`}
              >
                Comparison
              </button>
              <button
                type="button"
                onClick={() => setViewMode('financing')}
                className={`px-2.5 py-1 rounded-[2px] text-[11px] font-semibold transition-all ${
                  viewMode === 'financing'
                    ? 'bg-[var(--color-brand)] text-white '
                    : 'text-[var(--color-text-tertiary)] hover:text-[var(--color-text-secondary)]'
                }`}
              >
                Financing
              </button>
              <button
                type="button"
                onClick={() => setViewMode('arrears')}
                className={`px-2.5 py-1 rounded-[2px] text-[11px] font-semibold transition-all ${
                  viewMode === 'arrears'
                    ? 'bg-[#B3261E] text-white '
                    : 'text-[var(--color-text-tertiary)] hover:text-[var(--color-text-secondary)]'
                }`}
              >
                Arrears
              </button>
            </div>
          </div>

          {/* Main Bar Chart Container */}
          <div className="w-full h-64 sm:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={barData}
                barGap={8}
                margin={{ top: 12, right: 12, left: -10, bottom: 4 }}
              >
                

                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--color-border)"
                  opacity={0.6}
                />

                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: 'var(--color-text-secondary)', fontWeight: 600 }}
                  axisLine={{ stroke: 'var(--color-border)' }}
                  tickLine={false}
                  dy={6}
                />

                <YAxis
                  tickFormatter={formatRMShort}
                  tick={{
                    fontSize: 10,
                    fill: 'var(--color-text-tertiary)',
                    fontFamily: 'var(--font-archivo), sans-serif',
                  }}
                  axisLine={false}
                  tickLine={false}
                  width={76}
                />

                <Tooltip
                  content={<BarTooltip />}
                  cursor={{ fill: 'var(--color-surface-raised)', opacity: 0.4 }}
                />

                {(viewMode === 'all' || viewMode === 'financing') && (
                  <Bar
                    dataKey="Financing"
                    name="Capital Financing"
                    fill="#211E17"
                    radius={[1, 1, 0, 0]}
                    maxBarSize={viewMode === 'all' ? 36 : 54}
                    animationDuration={600}
                    style={onInspect ? { cursor: 'pointer' } : undefined}
                    onClick={(data) => {
                      const key =
                        (data as { key?: string })?.key ??
                        (data as { payload?: { key?: string } })?.payload?.key
                      if (key && onInspect) onInspect(`category:${key}`)
                    }}
                  />
                )}

                {(viewMode === 'all' || viewMode === 'arrears') && (
                  <Bar
                    dataKey="Arrears"
                    name="Outstanding Arrears"
                    fill="#B3261E"
                    radius={[1, 1, 0, 0]}
                    maxBarSize={viewMode === 'all' ? 36 : 54}
                    animationDuration={600}
                    style={onInspect ? { cursor: 'pointer' } : undefined}
                    onClick={(data) => {
                      const key =
                        (data as { key?: string })?.key ??
                        (data as { payload?: { key?: string } })?.payload?.key
                      if (key && onInspect) onInspect(`category:${key}`)
                    }}
                  />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Interactive Category Cards Strip — klik buka modal sumber data */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-[var(--color-border)]">
            {categories.map((cat) => {
              const hasArrears = cat.tunggakan > 0
              const cardInner = (
                <>
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-[var(--color-text-primary)] group-hover:text-[var(--color-brand)] transition-colors truncate">
                      {cat.name}
                    </span>
                    {onInspect ? (
                      <Info
                        size={13}
                        className="text-[var(--color-text-tertiary)] group-hover:text-[var(--color-brand)] shrink-0"
                      />
                    ) : (
                      <ArrowUpRight
                        size={13}
                        className="text-[var(--color-text-tertiary)] group-hover:text-[var(--color-brand)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      />
                    )}
                  </div>

                  <div className="mt-2 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[var(--color-text-tertiary)]">Financing:</span>
                      <span className="font-[family-name:var(--font-archivo)] font-bold text-[var(--color-text-primary)]">
                        {formatRM(cat.pembiayaan)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[var(--color-text-tertiary)]">Arrears:</span>
                      {hasArrears ? (
                        <span className="font-[family-name:var(--font-archivo)] font-bold text-[#B3261E] ">
                          {formatRM(cat.tunggakan)}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#526247] ">
                          <CheckCircle2 size={11} /> 0.00
                        </span>
                      )}
                    </div>
                  </div>
                </>
              )
              if (onInspect) {
                return (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => goCategoryDrill(cat.key)}
                    title="Click to inspect data source"
                    className="group flex flex-col justify-between p-3 rounded-[2px] bg-[var(--color-surface-raised)] hover:bg-[var(--color-surface-raised)]/80 border border-[var(--color-border)] hover:border-[var(--color-brand)]/40 transition-all shadow-2xs text-left cursor-pointer"
                  >
                    {cardInner}
                  </button>
                )
              }
              return (
                <Link
                  key={cat.key}
                  href={cat.href}
                  className="group flex flex-col justify-between p-3 rounded-[2px] bg-[var(--color-surface-raised)] hover:bg-[var(--color-surface-raised)]/80 border border-[var(--color-border)] hover:border-[var(--color-brand)]/40 transition-all shadow-2xs no-underline"
                >
                  {cardInner}
                </Link>
              )
            })}
          </div>
        </div>

        {/* Chart 2: Donut Chart â€” Overall Status Health */}
        <div className="bg-[var(--color-surface)] rounded-[2px] border border-[var(--color-border)] p-5 sm:p-6  flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-[family-name:var(--font-archivo)] font-bold text-[var(--color-text-primary)]">
                Portfolio Status
              </h2>
              <span className="text-[10px] font-[family-name:var(--font-archivo)] uppercase font-bold text-[var(--color-brand)] bg-[var(--color-brand-subtle)] px-2 py-0.5 rounded-[2px] border border-[var(--color-brand)]/20">
                {activePct}% Active
              </span>
            </div>
            <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
              Current operational state across {totalCount} facilities
            </p>
          </div>

          {/* Donut filter: tapis carta ikut kategori — klik segmen/baris untuk
              buka senarai fasiliti berkenaan */}
          <div
            className="flex flex-wrap gap-1.5"
            role="tablist"
            aria-label="Filter donut by category"
          >
            {[{ key: 'all', name: 'All' }, ...categories.filter((c) => DONUT_KAT_DB[c.key])].map(
              (c) => {
                const active = donutKategori === c.key
                return (
                  <button
                    key={c.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setDonutKategori(c.key)}
                    className={`px-2.5 py-1 rounded-[2px] text-[11px] font-semibold border transition-colors ${
                      active
                        ? 'bg-[var(--color-brand)] text-white border-[var(--color-brand)]'
                        : 'bg-[var(--color-surface)] text-[var(--color-text-secondary)] border-[var(--color-border)] hover:bg-[var(--color-surface-raised)] hover:text-[var(--color-text-primary)]'
                    }`}
                  >
                    {c.name}
                  </button>
                )
              }
            )}
          </div>

          {/* Donut with Center Stats Label */}
          <div className="relative flex items-center justify-center my-1">
            <div className="w-full h-44">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={54}
                    outerRadius={78}
                    paddingAngle={3}
                    dataKey="value"
                    strokeWidth={0}
                    style={{ cursor: 'pointer', outline: 'none' }}
                    onClick={(d) => {
                      const key =
                        (d as { key?: string })?.key ??
                        (d as { payload?: { key?: string } })?.payload?.key
                      if (key) goStatusDrill(key)
                    }}
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={index} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<PieTooltip total={totalCount} />} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            {/* Centered Stat Content */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-2xl font-black font-[family-name:var(--font-archivo)] text-[var(--color-text-primary)] leading-none">
                {totalCount}
              </span>
              <span className="text-[10px] uppercase font-bold tracking-wider text-[var(--color-text-tertiary)] mt-1">
                Facilities
              </span>
            </div>
          </div>

          {/* Status Breakdown Legend Rows — klik buka modal sumber data */}
          <div className="space-y-2 pt-1 border-t border-[var(--color-border)]">
            {donutStatuses.map((st) => {
              const pct = totalCount > 0 ? ((st.count / totalCount) * 100).toFixed(0) : '0'
              const displayColor = STATUS_COLORS[st.key] ?? st.color
              const rowInner = (
                <>
                  <div className="flex items-center gap-2">
                    <Circle size={10} fill={displayColor} color={displayColor} aria-hidden />
                    <span className="text-[var(--color-text-secondary)] font-semibold group-hover:text-[var(--color-brand)] group-hover:underline">
                      {st.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-[family-name:var(--font-archivo)]">
                    <span className="font-bold text-[var(--color-text-primary)]">{st.count}</span>
                    <span className="text-[10px] text-[var(--color-text-tertiary)]">({pct}%)</span>
                  </div>
                </>
              )
              if (onInspect) {
                return (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => goStatusDrill(st.key)}
                    title={`Inspect source: ${st.label}`}
                    className="w-full flex items-center justify-between text-xs py-1 px-1.5 rounded-[2px] hover:bg-[var(--color-surface-raised)] transition-colors group cursor-pointer"
                  >
                    {rowInner}
                  </button>
                )
              }
              return (
                <Link
                  key={st.key}
                  href={statusDrillHref(st.key)}
                  title={`View ${st.label} facilities`}
                  className="flex items-center justify-between text-xs py-1 px-1.5 rounded-[2px] hover:bg-[var(--color-surface-raised)] transition-colors group"
                >
                  {rowInner}
                </Link>
              )
            })}
          </div>

          {/* Collateral Coverage Card — klik buka modal sumber data (nilai dari tanah_jv) */}
          {onInspect ? (
            <button
              type="button"
              onClick={() => onInspect('totalCagaran')}
              title="Click to inspect data source"
              className="group w-full p-3.5 rounded-[2px] bg-[#F1ECE2] border border-[#D6CFC2] hover:border-[#D6CFC2] hover:bg-[#F1ECE2] transition-colors text-xs flex items-center justify-between gap-3 cursor-pointer text-left"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-[2px] bg-[#F1ECE2] text-[#211E17]  flex items-center justify-center shrink-0">
                  <Landmark size={16} />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] uppercase font-bold text-[var(--color-text-tertiary)] tracking-wider truncate">
                    Land Collateral (LTV)
                  </p>
                  <p className="font-[family-name:var(--font-archivo)] font-bold text-[var(--color-text-primary)] group-hover:text-[var(--color-brand)] group-hover:underline text-sm truncate">
                    {formatRM(totalCagaran)}
                  </p>
                </div>
              </div>
              <Info
                size={14}
                className="text-[var(--color-text-tertiary)] group-hover:text-[var(--color-brand)] shrink-0"
              />
            </button>
          ) : (
            <Link
              href="/dashboard/fasiliti?kategori=tanah_lot"
              title="View the land parcels behind this collateral value"
              className="group p-3.5 rounded-[2px] bg-[#F1ECE2] border border-[#D6CFC2] hover:border-[#D6CFC2] hover:bg-[#F1ECE2] transition-colors text-xs flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-[2px] bg-[#F1ECE2] text-[#211E17]  flex items-center justify-center shrink-0">
                  <Landmark size={16} />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] uppercase font-bold text-[var(--color-text-tertiary)] tracking-wider truncate">
                    Land Collateral (LTV)
                  </p>
                  <p className="font-[family-name:var(--font-archivo)] font-bold text-[var(--color-text-primary)] group-hover:text-[var(--color-brand)] group-hover:underline text-sm truncate">
                    {formatRM(totalCagaran)}
                  </p>
                </div>
              </div>
              <ArrowUpRight
                size={14}
                className="text-[var(--color-text-tertiary)] group-hover:text-[var(--color-brand)] transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 shrink-0"
              />
            </Link>
          )}
        </div>
      </div>

      {/* â”€â”€ Section 2: Overdue Attention List â”€â”€ */}
    </div>
  )
}

// ─── Section 1: Action-Required & Priority Overdue Facilities ─────────────────
// Dipindah ke atas (sebelum carta) sebab ini paling penting — senarai priority
// akaun berisiko yang perlu follow-up segera.
function OverdueAttentionList({
  overdueList,
  onInspect,
}: {
  overdueList: OverdueItem[]
  onInspect?: (metricKey: string) => void
}) {
  return (
    <div className="bg-[var(--color-surface)] rounded-[2px] border border-[var(--color-border)] p-5 sm:p-6  space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-[2px] bg-[#F5E6E1] text-[#B3261E]  flex items-center justify-center">
            <ShieldAlert size={17} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-[family-name:var(--font-archivo)] font-bold text-[var(--color-text-primary)]">
                Action-Required &amp; Priority Overdue Facilities
              </h2>
              {onInspect && (
                <button
                  type="button"
                  onClick={() => onInspect('overdueList')}
                  title="Inspect source for this list"
                  aria-label="Inspect overdue list source"
                  className="w-6 h-6 rounded-[2px] hover:bg-[var(--color-surface-raised)] flex items-center justify-center text-[var(--color-text-tertiary)] hover:text-[var(--color-brand)] transition-colors"
                >
                  <Info size={14} />
                </button>
              )}
            </div>
            <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
              Immediate follow-up priority list for high-risk accounts
            </p>
          </div>
        </div>

        <Link
          href="/dashboard/fasiliti?status=tertunggak"
          className="inline-flex items-center gap-1 text-xs font-bold text-[var(--color-brand)] hover:underline"
        >
          <span>View All Overdue</span>
          <ArrowUpRight size={14} />
        </Link>
      </div>

      {overdueList.length === 0 ? (
        <div className="p-8 rounded-[2px] bg-[var(--color-surface-raised)] border border-[var(--color-border)] text-center space-y-2">
          <div className="w-10 h-10 rounded-[2px] bg-[#EAEDE4] text-[#526247]  flex items-center justify-center mx-auto">
            <CheckCircle2 size={20} />
          </div>
          <p className="text-xs font-bold text-[var(--color-text-primary)]">
            Clean Portfolio Status
          </p>
          <p className="text-xs text-[var(--color-text-tertiary)] max-w-sm mx-auto">
            All facilities are currently on schedule with no critical overdue arrears.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-[2px] border border-[var(--color-border)]">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--color-border)] text-[var(--color-text-tertiary)] uppercase tracking-wider bg-[var(--color-surface-raised)] text-[10px] font-bold">
                <th className="px-4 py-3.5 text-center">Priority</th>
                <th className="px-4 py-3.5">Ref Code</th>
                <th className="px-4 py-3.5">Borrower / Contractor</th>
                <th className="px-4 py-3.5">Capital Financier</th>
                <th className="px-4 py-3.5 text-right">Committed Capital</th>
                <th className="px-4 py-3.5 text-right">Current Arrears</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-center" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)] bg-[var(--color-surface)]">
              {overdueList.map((item, idx) => (
                <tr
                  key={item.id}
                  className="hover:bg-[var(--color-surface-raised)]/60 transition-colors"
                >
                  <td className="px-4 py-3.5 text-center">
                    <span
                      title={`Priority #${idx + 1} — highest arrears first`}
                      className={`inline-flex w-7 h-7 items-center justify-center rounded-[2px] text-xs font-black tabular-nums border ${
                        idx === 0
                          ? 'bg-[#B3261E] text-white border-[#D6CFC2] '
                          : idx < 3
                            ? 'bg-[#F1EBDD] text-[#946728]  border-[#D6CFC2]'
                            : 'bg-[var(--color-surface-raised)] text-[var(--color-text-tertiary)] border-[var(--color-border)]'
                      }`}
                    >
                      {idx + 1}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 font-[family-name:var(--font-archivo)] font-medium text-[var(--color-brand)]">
                    {item.kod_rujukan}
                  </td>
                  <td className="px-4 py-3.5 font-bold text-[var(--color-text-primary)]">
                    {item.nama_peminjam}
                  </td>
                  <td className="px-4 py-3.5 text-[var(--color-text-secondary)]">
                    {item.pembiaya_modal}
                  </td>
                  <td className="px-4 py-3.5 text-right font-[family-name:var(--font-archivo)] font-medium text-[var(--color-text-primary)]">
                    {formatRM(item.jumlah_pembiayaan)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-[family-name:var(--font-archivo)] font-bold text-[#B3261E]  bg-[#F5E6E1]">
                    {formatRM(effectiveArrears(item))}
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-[2px] text-[10px] font-bold uppercase tracking-wider bg-[#F5E6E1] text-[#B3261E]  border border-[#D6CFC2]">
                      <AlertTriangle size={10} />
                      {item.status_fasiliti === 'tindakan_guaman' ? 'Legal Action' : 'Overdue'}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <Link
                      href={`/dashboard/fasiliti/${item.id}`}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--color-brand)] hover:underline"
                    >
                      Open &rarr;
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export interface MonthlyTrendPoint {
  label: string
  count: number
  pembiayaan: number
  tunggakan: number
}

// ─── Monthly Trend Area Chart ───────────────────────────────────────────────
function TrendTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: Array<{ dataKey: string; value: number }>
  label?: string
}) {
  if (!active || !payload?.length) return null
  const financing = payload.find((p) => p.dataKey === 'pembiayaan')?.value ?? 0
  const arrears = payload.find((p) => p.dataKey === 'tunggakan')?.value ?? 0
  const count = payload.find((p) => p.dataKey === 'count')?.value ?? 0
  const ratio = financing > 0 ? ((arrears / financing) * 100).toFixed(1) : '0'
  return (
    <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[2px]  p-3.5 text-xs min-w-[200px] ">
      <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-2 mb-2.5">
        <span className="font-bold text-[var(--color-text-primary)] font-[family-name:var(--font-archivo)] text-sm">
          {label}
        </span>
        <span className="text-[10px] font-[family-name:var(--font-archivo)] font-bold px-2 py-0.5 rounded-[2px] bg-[var(--color-brand)]/10 text-[var(--color-brand)] border border-[var(--color-brand)]/20">
          {count} new
        </span>
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-4">
          <span className="text-[var(--color-text-secondary)]">Financing:</span>
          <span className="font-[family-name:var(--font-archivo)] font-bold text-[var(--color-text-primary)]">
            {formatRM(financing)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[var(--color-text-secondary)]">Arrears:</span>
          <span
            className={`font-[family-name:var(--font-archivo)] font-bold ${arrears > 0 ? 'text-[#B3261E] ' : 'text-[var(--color-text-primary)]'}`}
          >
            {formatRM(arrears)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[var(--color-text-secondary)]">Arrears ratio:</span>
          <span className="font-[family-name:var(--font-archivo)] font-bold text-[var(--color-text-primary)]">{ratio}%</span>
        </div>
      </div>
    </div>
  )
}

export function MonthlyTrendChart({
  data,
  onInspect,
}: {
  data: MonthlyTrendPoint[]
  onInspect?: (metricKey: string) => void
}) {
  if (!data || data.length === 0) return null
  return (
    <div className="bg-[var(--color-surface)] rounded-[2px] border border-[var(--color-border)] p-5 sm:p-6 ">
      <div className="flex items-center gap-2 mb-1">
        <TrendingUp size={17} strokeWidth={1.5} aria-hidden />
        <h2 className="text-base font-[family-name:var(--font-archivo)] font-bold text-[var(--color-text-primary)]">
          New Financing by Registration Month
        </h2>
        {onInspect && (
          <button
            type="button"
            onClick={() => onInspect('trend')}
            title="Inspect source for this chart"
            aria-label="Inspect monthly trend source"
            className="w-6 h-6 rounded-[2px] hover:bg-[var(--color-surface-raised)] flex items-center justify-center text-[var(--color-text-tertiary)] hover:text-[var(--color-brand)] transition-colors"
          >
            <Info size={14} />
          </button>
        )}
      </div>
      <p className="text-xs text-[var(--color-text-secondary)] mb-4">
        New financing added each month over the last 12 months — red shows how much of that
        month&apos;s batch is in arrears today
        {onInspect ? ' — click any point for a monthly breakdown' : ''}
      </p>

      <div className="w-full h-56">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ top: 8, right: 12, left: -6, bottom: 0 }}
            style={onInspect ? { cursor: 'pointer' } : undefined}
            onClick={(state) => {
              const label = (state as { activeLabel?: string })?.activeLabel
              if (label && onInspect) onInspect(`trendMonth:${label}`)
            }}
          >
            
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="var(--color-border)"
              opacity={0.6}
            />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10, fill: 'var(--color-text-secondary)', fontWeight: 600 }}
              axisLine={{ stroke: 'var(--color-border)' }}
              tickLine={false}
              dy={6}
              interval="preserveStartEnd"
            />
            <YAxis
              tickFormatter={formatRMShort}
              tick={{ fontSize: 10, fill: 'var(--color-text-tertiary)', fontFamily: 'monospace' }}
              axisLine={false}
              tickLine={false}
              width={70}
            />
            <Tooltip content={<TrendTooltip />} />
            <Legend
              iconType="circle"
              iconSize={8}
              wrapperStyle={{ fontSize: 11, fontWeight: 600, paddingTop: 8 }}
            />
            <Area
              type="monotone"
              dataKey="pembiayaan"
              name="New financing"
              stroke="#211E17"
              strokeWidth={2.5}
              fill="#211E17" fillOpacity={0.06}
              animationDuration={600}
            />
            <Area
              type="monotone"
              dataKey="tunggakan"
              name="In arrears today"
              stroke="#B3261E"
              strokeWidth={2}
              fill="#B3261E" fillOpacity={0.07}
              animationDuration={600}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
