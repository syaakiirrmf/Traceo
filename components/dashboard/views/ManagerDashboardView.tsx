'use client'

import React from 'react'
import Link from 'next/link'
import {
  Landmark,
  MapPin,
  Plus,
  Briefcase,
  AlertTriangle,
  CheckCircle2,
  BarChart3,
  ArrowUpRight,
} from 'lucide-react'
import { formatCurrency } from '@/lib/utils'
import { effectiveArrears } from '@/lib/arrears'
import { DashboardTypeTabs } from '@/components/dashboard/DashboardTypeTabs'
import {
  DashboardChartsLazy,
  MonthlyTrendChartLazy,
} from '@/components/dashboard/DashboardChartsLazy'
import { type MonthlyTrendPoint } from '@/components/dashboard/DashboardCharts'

export interface ManagerDashboardViewProps {
  totalPembiayaan: number
  totalTunggakan: number
  totalCagaran: number
  fasilitiList: Array<{
    id: string
    kod_rujukan: string
    kategori: string
    nama_peminjam: string
    pembiaya_modal: string
    jumlah_pembiayaan: number
    jumlah_tunggakan_semasa: number
    jumlah_waive_md?: number | null
    status_fasiliti: string
    dicipta_pada?: string
    dikemaskini_pada?: string | null
  }>
  tanahList: Array<{
    id: string
    no_lot: string
    tempat?: string | null
    daerah?: string | null
    negeri?: string | null
    anggaran_nilaian: number | null
  }>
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
  monthlyTrend: MonthlyTrendPoint[]
}

const STATUS_LABELS = {
  aktif: 'Active',
  tertunggak: 'Overdue',
  tindakan_guaman: 'Legal Action',
  selesai: 'Completed',
} as const

const STATUS_STYLES = {
  aktif: 'bg-[#0066FF]/10 text-[#0066FF] border-[#0066FF]/20',
  tertunggak: 'bg-amber-500/10 text-amber-600 border-amber-500/20',
  tindakan_guaman: 'bg-rose-500/10 text-rose-600 border-rose-500/20',
  selesai: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20',
} as const

export function ManagerDashboardView({
  totalPembiayaan,
  totalTunggakan,
  totalCagaran,
  fasilitiList,
  tanahList,
  categoryData,
  statusData,
  overdueList,
  monthlyTrend,
}: ManagerDashboardViewProps) {
  const activeCount = fasilitiList.filter((f) => f.status_fasiliti === 'aktif').length
  const overdueCount = fasilitiList.filter(
    (f) => f.status_fasiliti === 'tertunggak' || f.status_fasiliti === 'tindakan_guaman'
  ).length

  return (
    <div className="min-w-0 space-y-5 sm:space-y-6 max-w-[1600px] font-dm">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/70 pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11.5px] font-bold border border-[#0066FF]/20 bg-[#EBF2FF] text-[#0066FF]">
              <Briefcase size={12} />
              JV Operations &bull; Management Dashboard
            </span>
          </div>
          <h1 className="text-2xl sm:text-[clamp(1.4rem,1.1rem+2.5vw,1.875rem)] font-fustat font-black tracking-tight text-slate-900">
            Management Dashboard
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Operational facility management, officer supervision, and monitoring of overdue
            accounts.
          </p>
        </div>

        {/* Quick Manager Actions */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <Link
            href="/dashboard/fasiliti?kategori=tanah_lot"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200/80 bg-white text-xs font-bold text-slate-700 hover:text-[#0066FF] hover:border-[#0066FF]/30 transition-all duration-200 shadow-xs"
          >
            <MapPin size={14} className="text-[#0066FF]" />
            MD Land (JV)
          </Link>
          <Link
            href="/dashboard/fasiliti/tambah"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0066FF] text-white text-xs font-bold hover:bg-[#0048CC] transition-all duration-200 shadow-xs font-fustat"
          >
            <Plus size={14} /> Add Facility
          </Link>
        </div>
      </div>

      <DashboardTypeTabs />

      {/* Manager Operational KPI Cards */}
      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Active Accounts */}
        <div className="min-w-0 overflow-hidden p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Active Facilities
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#0066FF]/10 text-[#0066FF] flex items-center justify-center">
              <CheckCircle2 size={18} />
            </div>
          </div>
          <p className="text-[clamp(1.4rem,1.1rem+2.5vw,1.875rem)] font-fustat font-black tabular-nums leading-none break-words min-w-0 text-slate-900 tracking-tight">
            {activeCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Total financing:{' '}
            <span className="font-semibold text-slate-700">{formatCurrency(totalPembiayaan)}</span>
          </p>
        </div>

        {/* Overdue Accounts */}
        <div className="min-w-0 overflow-hidden p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Overdue Accounts
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
              <AlertTriangle size={18} />
            </div>
          </div>
          <p className="text-[clamp(1.4rem,1.1rem+2.5vw,1.875rem)] font-fustat font-black tabular-nums leading-none break-words min-w-0 text-amber-600 tracking-tight">
            {overdueCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Requires assignment &amp; follow-up
          </p>
        </div>

        {/* Total Arrears */}
        <div className="min-w-0 overflow-hidden p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Total Arrears Balance
            </span>
            <div className="w-9 h-9 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center">
              <BarChart3 size={18} />
            </div>
          </div>
          <p className="text-[clamp(1.4rem,1.1rem+2.5vw,1.875rem)] font-fustat font-black tabular-nums leading-none break-words min-w-0 text-rose-600 tracking-tight">
            {formatCurrency(totalTunggakan)}
          </p>
          <p className="text-xs text-slate-500 mt-1">Manager collection target</p>
        </div>

        {/* Collateral Value */}
        <div className="min-w-0 overflow-hidden p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Land Collateral Value
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <Landmark size={18} />
            </div>
          </div>
          <p className="text-[clamp(1.4rem,1.1rem+2.5vw,1.875rem)] font-fustat font-black tabular-nums leading-none break-words min-w-0 text-slate-900 tracking-tight">
            {formatCurrency(totalCagaran)}
          </p>
          <p className="text-xs text-slate-500 mt-1">Property collateral coverage</p>
        </div>
      </div>

      {/* Category Breakdown & Operations Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <DashboardChartsLazy
            categories={categoryData}
            statuses={statusData}
            totalCagaran={totalCagaran}
            overdueList={overdueList}
            facilities={fasilitiList}
          />
          <div className="mt-6">
            <MonthlyTrendChartLazy data={monthlyTrend} />
          </div>
        </div>

        {/* Actionable Overdue Accounts List */}
        <div className="space-y-4">
          <h2 className="text-base font-fustat font-bold text-slate-900 flex items-center gap-2">
            <AlertTriangle size={16} className="text-amber-600" />
            Overdue Accounts Requiring Action ({overdueList.length})
          </h2>

          <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-3">
            {overdueList.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">No overdue accounts so far.</p>
            ) : (
              overdueList.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-[#0066FF]">
                        {item.kod_rujukan}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${STATUS_STYLES[item.status_fasiliti as keyof typeof STATUS_STYLES]}`}
                      >
                        {STATUS_LABELS[item.status_fasiliti as keyof typeof STATUS_LABELS] ||
                          item.status_fasiliti}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-slate-900 mt-1">{item.nama_peminjam}</p>
                    <p className="text-xs font-bold text-rose-600 mt-0.5">
                      {formatCurrency(effectiveArrears(item))}
                    </p>
                  </div>

                  <Link
                    href={`/dashboard/fasiliti/${item.id}`}
                    className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-600 hover:text-[#0066FF] hover:border-[#0066FF]/30 transition-colors flex-shrink-0"
                  >
                    <ArrowUpRight size={14} />
                  </Link>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
