'use client'

import React from 'react'
import Link from 'next/link'
import {
  Building2,
  Landmark,
  Plus,
  ShieldCheck,
  Users,
  FileText,
  AlertTriangle,
  ArrowUpRight,
} from 'lucide-react'
import { formatCurrency } from '@/lib/utils'
import { DashboardTypeTabs } from '@/components/dashboard/DashboardTypeTabs'
import {
  DashboardChartsLazy,
  MonthlyTrendChartLazy,
} from '@/components/dashboard/DashboardChartsLazy'
import { type MonthlyTrendPoint } from '@/components/dashboard/DashboardCharts'
import type { StatusCounts } from '@/lib/dashboard/types'

export interface AdminDashboardViewProps {
  totalPembiayaan: number
  totalTunggakan: number
  totalCagaran: number
  usersCount: number
  auditCount: number
  facilityCount: number
  statusCountsByKategori: Record<string, StatusCounts>
  categoryData: Array<{
    name: string
    key: string
    href: string
    count: number
    pembiayaan: number
    tunggakan: number
  }>
  statusData: Array<{
    label: string
    key: string
    count: number
    color: string
  }>
  overdueList: Array<{
    id: string
    kod_rujukan: string
    nama_peminjam: string
    pembiaya_modal: string
    jumlah_pembiayaan: number
    kategori: string
    jumlah_tunggakan_semasa: number
    jumlah_waive_md?: number | null
    status_fasiliti: string
  }>
  kpi: {
    arrearsRatio: number
    collectionRate: number
    activeCount: number
    overdueCount: number
    legalCount: number
    avgFinancing: number
  }
  topFinanciers: Array<{
    nama: string
    count: number
    pembiayaan: number
    tunggakan: number
  }>
  maxFinancierExposure: number
  monthlyTrend: MonthlyTrendPoint[]
}

export function AdminDashboardView({
  totalPembiayaan,
  totalTunggakan,
  totalCagaran,
  usersCount,
  auditCount,
  facilityCount,
  statusCountsByKategori,
  categoryData,
  statusData,
  overdueList,
  kpi,
  topFinanciers,
  maxFinancierExposure,
  monthlyTrend,
}: AdminDashboardViewProps) {
  const metrics = [
    { label: 'Financed capital', value: formatCurrency(totalPembiayaan), note: facilityCount + ' facilities registered', icon: Building2 },
    { label: 'Outstanding arrears', value: formatCurrency(totalTunggakan), note: 'Current balance across all facilities', icon: AlertTriangle, attention: true },
    { label: 'Land collateral', value: formatCurrency(totalCagaran), note: 'Registered property value', icon: Landmark },
    { label: 'System access', value: usersCount + ' users', note: auditCount + ' audit records', icon: Users },
  ]

  return (
    <div className="registry-dashboard">
      <header className="registry-heading">
        <div>
          <h1>Executive Dashboard</h1>
          <p>Facility financing, account status and follow-up priorities.</p>
        </div>
        <div className="registry-actions">
          <Link href="/dashboard/users" className="registry-action"><Users size={15} aria-hidden /> Users ({usersCount})</Link>
          <Link href="/dashboard/audit" className="registry-action"><FileText size={15} aria-hidden /> Audit log</Link>
          <Link href="/dashboard/fasiliti/tambah" className="registry-action registry-action-primary"><Plus size={16} aria-hidden /> Add facility</Link>
        </div>
      </header>
      <DashboardTypeTabs />
      <section aria-label="Portfolio summary" className="registry-kpi-grid">
        {metrics.map(({ label, value, note, icon: Icon, attention }) => (
          <div key={label} className={attention ? 'registry-kpi-cell registry-kpi-attention' : 'registry-kpi-cell'}>
            <div className="registry-metric-label"><span>{label}</span><Icon size={19} strokeWidth={1.5} aria-hidden /></div>
            <p className="registry-metric-value" title={value}>{value}</p>
            <p className="registry-metric-note">{note}</p>
          </div>
        ))}
      </section>
      <dl className="registry-ratio-band">
        <div><dt>Arrears ratio</dt><dd>{kpi.arrearsRatio.toFixed(1)}<small>%</small></dd><span>Arrears versus financing</span></div>
        <div><dt>Collection rate</dt><dd>{kpi.collectionRate.toFixed(1)}<small>%</small></dd><span>Portion of financing collected</span></div>
        <div><dt>At-risk accounts</dt><dd className="registry-seal">{kpi.overdueCount + kpi.legalCount}</dd><span>{kpi.overdueCount} overdue · {kpi.legalCount} legal action</span></div>
        <div><dt>Average financing</dt><dd className="registry-ratio-money" title={formatCurrency(kpi.avgFinancing)}>{formatCurrency(kpi.avgFinancing)}</dd><span>Per facility</span></div>
      </dl>
      <div className="registry-section-title"><h2>Portfolio &amp; follow-up</h2><span><ShieldCheck size={14} aria-hidden /> Admin access</span></div>
      <DashboardChartsLazy categories={categoryData} statuses={statusData} totalCagaran={totalCagaran} overdueList={overdueList} statusCountsByKategori={statusCountsByKategori} />
      <div className="registry-bottom-grid">
        <div className="min-w-0">
          {monthlyTrend.length > 0 ? <MonthlyTrendChartLazy data={monthlyTrend} /> : (
            <section className="registry-panel registry-empty"><h2>Financing by registration month</h2><p>No monthly financing records available for this selection.</p></section>
          )}
        </div>
        <section className="registry-panel registry-financiers">
          <div className="registry-panel-heading"><div><h2>Financier exposure</h2><p>Capital committed across facilities</p></div><Landmark size={20} strokeWidth={1.5} aria-hidden /></div>
          {topFinanciers.length === 0 ? <p className="registry-empty-note">No financier data for this selection.</p> : (
            <ol className="registry-financier-list">
              {topFinanciers.map((f, index) => {
                const pct = Math.min(100, Math.max(0, maxFinancierExposure > 0 ? (f.pembiayaan / maxFinancierExposure) * 100 : 0))
                const href = f.nama === 'Not Specified' ? null : '/dashboard/fasiliti?financier=' + encodeURIComponent(f.nama)
                return (
                  <li key={f.nama}>
                    <div className="registry-financier-name"><span className="registry-rank">{String(index + 1).padStart(2, '0')}</span>{href ? <Link href={href}>{f.nama}<ArrowUpRight size={14} aria-hidden /></Link> : <span>{f.nama}</span>}</div>
                    <div className="registry-financier-value"><strong>{formatCurrency(f.pembiayaan)}</strong><span>{f.count} facilities</span></div>
                    <div className="registry-exposure-track" aria-hidden><div style={{ width: pct + '%', background: f.tunggakan > 0 ? '#B3261E' : '#211E17' }} /></div>
                    <p>Arrears <span className={f.tunggakan > 0 ? 'registry-seal' : ''}>{formatCurrency(f.tunggakan)}</span></p>
                  </li>
                )
              })}
            </ol>
          )}
        </section>
      </div>
      <footer className="registry-page-footer"><span>Traceo / Facility register</span><Link href="/dashboard/summary">Open summary &amp; reports <ArrowUpRight size={14} aria-hidden /></Link></footer>
    </div>
  )
}
