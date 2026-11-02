'use client'

import React from 'react'
import Link from 'next/link'
import {
  Plus,
  AlertTriangle,
  CheckCircle2,
  BarChart3,
  Landmark,
  ArrowUpRight,
  ShieldAlert,
  MapPin,
} from 'lucide-react'
import { formatCurrency } from '@/lib/utils'
import { effectiveArrears } from '@/lib/arrears'
import { DashboardChartsLazy, MonthlyTrendChartLazy } from '@/components/dashboard/DashboardChartsLazy'
import { DashboardTypeTabs } from '@/components/dashboard/DashboardTypeTabs'
import { type MonthlyTrendPoint } from '@/components/dashboard/DashboardCharts'
import type { StatusCounts } from '@/lib/dashboard/types'

export interface ManagerDashboardViewProps {
  totalPembiayaan: number
  totalTunggakan: number
  totalCagaran: number
  statusCounts: StatusCounts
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
  monthlyTrend: MonthlyTrendPoint[]
}

const STATUS_STYLES = {
  aktif: 'bg-[#F0FDF4] text-[#16A34A] border-[#BBF7D0]',
  tertunggak: 'bg-[#FFFBEB] text-[#D97706] border-[#FDE68A]',
  tindakan_guaman: 'bg-[#FEF2F2] text-[#B3261E] border-[#FECACA]',
  selesai: 'bg-[#F4F4F5] text-[#71717A] border-[#E5E7EB]',
} as const

const STATUS_LABELS = {
  aktif: 'Active',
  tertunggak: 'Overdue',
  tindakan_guaman: 'Legal Action',
  selesai: 'Completed',
} as const

export function ManagerDashboardView({
  totalPembiayaan,
  totalTunggakan,
  totalCagaran,
  statusCounts,
  statusCountsByKategori,
  categoryData,
  statusData,
  overdueList,
  monthlyTrend,
}: ManagerDashboardViewProps) {
  const activeCount = statusCounts.aktif || 0
  const overdueCount = (statusCounts.tertunggak || 0) + (statusCounts.tindakan_guaman || 0)

  return (
    <div className="registry-dashboard">
      {/* Header */}
      <div className="registry-heading">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[2px] text-[11.5px] font-bold border border-[#E5E7EB] bg-[#F8F9FA] text-[#18181B]">
              <ShieldAlert size={12} />
              Management Operations Center
            </span>
          </div>
          <h1 className="text-xl font-[family-name:var(--font-archivo)] font-black leading-tight tracking-tight text-[#18181B]">
            Manager Dashboard
          </h1>
          <p className="text-xs text-[#71717A] mt-1">
            Operational facility management, officer supervision, and monitoring of overdue
            accounts.
          </p>
        </div>

        {/* Quick Manager Actions */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <Link
            href="/dashboard/fasiliti?kategori=tanah_lot"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[2px] border border-[#E5E7EB] bg-white text-xs font-bold text-[#18181B] hover:text-[#18181B] hover:border-[#18181B]/30 transition-all duration-200"
          >
            <MapPin size={14} className="text-[#18181B]" />
            MD Land (JV)
          </Link>
          <Link
            href="/dashboard/fasiliti/tambah"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[2px] bg-[#18181B] text-white text-xs font-bold hover:bg-[#B3261E] transition-all duration-200 font-[family-name:var(--font-archivo)]"
          >
            <Plus size={14} /> Add Facility
          </Link>
        </div>
      </div>

      <DashboardTypeTabs />

      {/* Manager Operational KPI Cards */}
      <div className="registry-kpi-grid registry-kpi-4">
        {/* Active Accounts */}
        <div className="min-w-0 overflow-hidden p-6 rounded-[2px] bg-white border border-[#E5E7EB]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#71717A]">
              Active Facilities
            </span>
            <div className="w-9 h-9 rounded-[2px] bg-[#18181B]/10 text-[#18181B] flex items-center justify-center">
              <CheckCircle2 size={18} />
            </div>
          </div>
          <p className="text-[clamp(1.4rem,1.1rem+2.5vw,1.875rem)] font-[family-name:var(--font-archivo)] font-black tabular-nums leading-none break-words min-w-0 text-[#18181B] tracking-tight">
            {activeCount}
          </p>
          <p className="text-xs text-[#71717A] mt-1">
            Total financing:{' '}
            <span className="font-semibold text-[#18181B]">{formatCurrency(totalPembiayaan)}</span>
          </p>
        </div>

        {/* Overdue Accounts */}
        <div className="min-w-0 overflow-hidden p-6 rounded-[2px] bg-white border border-[#E5E7EB]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#71717A]">
              Overdue Accounts
            </span>
            <div className="w-9 h-9 rounded-[2px] bg-[#FFFBEB] text-[#D97706] flex items-center justify-center">
              <AlertTriangle size={18} />
            </div>
          </div>
          <p className="text-[clamp(1.4rem,1.1rem+2.5vw,1.875rem)] font-[family-name:var(--font-archivo)] font-black tabular-nums leading-none break-words min-w-0 text-[#D97706] tracking-tight">
            {overdueCount}
          </p>
          <p className="text-xs text-[#71717A] mt-1">
            Requires assignment &amp; follow-up
          </p>
        </div>

        {/* Total Arrears */}
        <div className="min-w-0 overflow-hidden p-6 rounded-[2px] bg-white border border-[#E5E7EB]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#71717A]">
              Total Arrears Balance
            </span>
            <div className="w-9 h-9 rounded-[2px] bg-[#FEF2F2] text-[#B3261E] flex items-center justify-center">
              <BarChart3 size={18} />
            </div>
          </div>
          <p className="text-[clamp(1.4rem,1.1rem+2.5vw,1.875rem)] font-[family-name:var(--font-archivo)] font-black tabular-nums leading-none break-words min-w-0 text-[#B3261E] tracking-tight">
            {formatCurrency(totalTunggakan)}
          </p>
          <p className="text-xs text-[#71717A] mt-1">Manager collection target</p>
        </div>

        {/* Collateral Value */}
        <div className="min-w-0 overflow-hidden p-6 rounded-[2px] bg-white border border-[#E5E7EB]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#71717A]">
              Land Collateral Value
            </span>
            <div className="w-9 h-9 rounded-[2px] bg-[#F0FDF4] text-[#16A34A] flex items-center justify-center">
              <Landmark size={18} />
            </div>
          </div>
          <p className="text-[clamp(1.4rem,1.1rem+2.5vw,1.875rem)] font-[family-name:var(--font-archivo)] font-black tabular-nums leading-none break-words min-w-0 text-[#18181B] tracking-tight">
            {formatCurrency(totalCagaran)}
          </p>
          <p className="text-xs text-[#71717A] mt-1">Property collateral coverage</p>
        </div>
      </div>

      {/* Category Breakdown & Operations Chart */}
      <div className="registry-role-layout">
        <div className="registry-role-main">
          <DashboardChartsLazy
            categories={categoryData}
            statuses={statusData}
            totalCagaran={totalCagaran}
            overdueList={overdueList}
            statusCountsByKategori={statusCountsByKategori}
          />
          <div className="mt-6">
            <MonthlyTrendChartLazy data={monthlyTrend} />
          </div>
        </div>

        {/* Actionable Overdue Accounts List */}
        <div className="space-y-4">
          <h2 className="text-base font-[family-name:var(--font-archivo)] font-bold text-[#18181B] flex items-center gap-2">
            <AlertTriangle size={16} className="text-[#D97706]" />
            Overdue Accounts Requiring Action ({overdueList.length})
          </h2>

          <div className="p-6 rounded-[2px] bg-white border border-[#E5E7EB] space-y-4">
            {overdueList.length === 0 ? (
              <p className="text-xs text-[#71717A] text-center py-6">No overdue accounts so far.</p>
            ) : (
              overdueList.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-[2px] bg-[#F8F9FA] border border-[#E5E7EB] flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-[family-name:var(--font-archivo)] text-[11px] font-bold text-[#18181B]">
                        {item.kod_rujukan}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-[2px] text-[10px] font-bold border ${STATUS_STYLES[item.status_fasiliti as keyof typeof STATUS_STYLES]}`}
                      >
                        {STATUS_LABELS[item.status_fasiliti as keyof typeof STATUS_LABELS] ||
                          item.status_fasiliti}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-[#18181B] mt-1">{item.nama_peminjam}</p>
                    <p className="text-xs font-bold text-[#B3261E] mt-0.5">
                      {formatCurrency(effectiveArrears(item))}
                    </p>
                  </div>

                  <Link
                    href={`/dashboard/fasiliti/${item.id}`}
                    className="w-8 h-8 rounded-[2px] bg-white border border-[#E5E7EB] flex items-center justify-center text-[#71717A] hover:text-[#18181B] hover:border-[#18181B]/30 transition-colors flex-shrink-0"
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
