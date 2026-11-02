'use client'

import React from 'react'
import Link from 'next/link'
import {
  Building2,
  Landmark,
  UserRound,
  Eye,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  BarChart3,
  ExternalLink,
} from 'lucide-react'
import { formatCurrency } from '@/lib/utils'
import { DashboardTypeTabs } from '@/components/dashboard/DashboardTypeTabs'
import {
  DashboardChartsLazy,
  MonthlyTrendChartLazy,
} from '@/components/dashboard/DashboardChartsLazy'
import { type MonthlyTrendPoint } from '@/components/dashboard/DashboardCharts'
import type { StatusCounts } from '@/lib/dashboard/types'

export interface ViewerDashboardViewProps {
  totalPembiayaan: number
  totalTunggakan: number
  totalCagaran: number
  facilityCount: number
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
  monthlyTrend: MonthlyTrendPoint[]
}

export function ViewerDashboardView({
  totalPembiayaan,
  totalTunggakan,
  totalCagaran,
  facilityCount,
  statusCounts,
  statusCountsByKategori,
  categoryData,
  statusData,
  monthlyTrend,
}: ViewerDashboardViewProps) {
  const activeCount = statusCounts.aktif
  const totalCount = facilityCount
  const healthyRate = totalCount > 0 ? Math.round((activeCount / totalCount) * 100) : 100

  return (
    <div className="registry-dashboard">
      {/* Header */}
      <div className="registry-heading">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[2px] text-[11.5px] font-bold border border-[#E5E7EB] bg-[#F8F9FA] text-[#18181B]">
              <Eye size={12} />
              Portfolio Overview &bull; Read-Only Analytics
            </span>
          </div>
          <h1 className="text-xl font-[family-name:var(--font-archivo)] font-black leading-tight tracking-tight text-[#18181B]">
            Portfolio Overview
          </h1>
          <p className="text-xs text-[#71717A] mt-1">
            Portfolio analytics view and report downloads for reference &amp; meetings.
          </p>
        </div>

        {/* Quick Report Download Links */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <Link
            href="/dashboard/summary"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[2px] bg-[#211E17] text-white text-xs font-bold hover:bg-[#211E17] transition-all duration-200  font-[family-name:var(--font-archivo)]"
          >
            <FileSpreadsheet size={14} />
            Summary &amp; Report Center
          </Link>
        </div>
      </div>

      <DashboardTypeTabs />

      {/* Viewer Analytical KPI Cards */}
      <div className="registry-kpi-grid registry-kpi-3">
        {/* Total Portfolio Value */}
        <div className="min-w-0 overflow-hidden p-6 rounded-[2px] bg-white border border-[#E5E7EB] text-left w-full">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#71717A]">
              Total Portfolio Financed
            </span>
            <div className="w-9 h-9 rounded-[2px] bg-[#18181B]/10 text-[#18181B] flex items-center justify-center">
              <Building2 size={18} />
            </div>
          </div>
          <p className="text-[clamp(1.4rem,1.1rem+2.5vw,1.875rem)] font-[family-name:var(--font-archivo)] font-black tabular-nums leading-none break-words min-w-0 text-[#18181B] tracking-tight">
            {formatCurrency(totalPembiayaan)}
          </p>
          <p className="text-xs text-[#71717A] mt-1">
            Property collateral value:{' '}
            <span className="font-bold text-[#18181B]">{formatCurrency(totalCagaran)}</span>
          </p>
        </div>

        {/* Active Accounts Ratio */}
        <div className="min-w-0 overflow-hidden p-6 rounded-[2px] bg-white border border-[#E5E7EB] text-left w-full">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#71717A]">
              Active Portfolio Rate
            </span>
            <div className="w-9 h-9 rounded-[2px] bg-[#F0FDF4] text-[#16A34A] flex items-center justify-center">
              <CheckCircle2 size={18} />
            </div>
          </div>
          <p className="text-[clamp(1.4rem,1.1rem+2.5vw,1.875rem)] font-[family-name:var(--font-archivo)] font-black tabular-nums leading-none break-words min-w-0 text-[#16A34A] tracking-tight">
            {healthyRate}%
          </p>
          <p className="text-xs text-[#71717A] mt-1">
            {activeCount} of {totalCount} facilities active
          </p>
        </div>

        {/* Arrears Summary */}
        <div className="min-w-0 overflow-hidden p-6 rounded-[2px] bg-white border border-[#E5E7EB] text-left w-full">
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
          <p className="text-xs text-[#71717A] mt-1">Total current arrears across all accounts</p>
        </div>
      </div>

      {/* Category Summary Quick Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {categoryData.map((cat) => (
          <Link
            key={cat.key}
            href={cat.href}
            className="p-6 rounded-[2px] bg-white border border-[#E5E7EB] text-left hover:border-[#18181B]/40 transition-all group"
          >
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-[family-name:var(--font-archivo)] font-bold text-sm text-[#18181B] group-hover:text-[#18181B] transition-colors">
                {cat.name}
              </h3>
              <span className="text-xs font-bold text-[#18181B] bg-[#F8F9FA] px-2.5 py-0.5 rounded-[2px] border border-[#E5E7EB]">
                {cat.count} accounts
              </span>
            </div>
            <p className="text-xs text-[#71717A]">
              Financing:{' '}
              <span className="font-semibold text-[#18181B]">{formatCurrency(cat.pembiayaan)}</span>
            </p>
            <p className="text-xs text-[#71717A] mt-0.5">
              Arrears:{' '}
              <span className="font-semibold text-[#B3261E]">{formatCurrency(cat.tunggakan)}</span>
            </p>
            <span className="mt-3 text-xs font-bold text-[#18181B] inline-flex items-center gap-1 group-hover:underline">
              View Category Summary <ExternalLink size={12} />
            </span>
          </Link>
        ))}
      </div>

      {/* Read-Only Charts & Read-Only Directory */}
      <div className="registry-role-layout">
        <div className="registry-role-main">
          <DashboardChartsLazy
            categories={categoryData}
            statuses={statusData}
            totalCagaran={totalCagaran}
            overdueList={[]}
            statusCountsByKategori={statusCountsByKategori}
          />
          <div className="mt-6">
            <MonthlyTrendChartLazy data={monthlyTrend} />
          </div>
        </div>

        {/* Quick Report Download Center Card */}
        <div className="space-y-4">
          <h2 className="text-base font-[family-name:var(--font-archivo)] font-bold text-[#18181B] flex items-center gap-2">
            <Download size={16} className="text-[#18181B]" />
            Report Download Center
          </h2>

          <div className="p-6 rounded-[2px] bg-white border border-[#E5E7EB] space-y-4">
            <p className="text-xs text-[#71717A] leading-relaxed">
              Generate and download full chronology reports in PDF and Word (.docx) format by
              category:
            </p>

            <Link
              href="/dashboard/summary/jv1"
              className="flex items-center justify-between p-3 rounded-[2px] bg-[#F8F9FA] border border-[#E5E7EB] hover:bg-[#F4F4F5] hover:border-[#18181B]/30 transition-colors group"
            >
              <div className="flex items-center gap-2.5">
                <Building2 size={16} className="text-[#18181B]" />
                <span className="text-xs font-bold text-[#18181B] group-hover:text-[#18181B]">
                  JV 1 Summary Report
                </span>
              </div>
              <Download size={14} className="text-[#71717A] group-hover:text-[#18181B]" />
            </Link>

            <Link
              href="/dashboard/summary/jv2"
              className="flex items-center justify-between p-3 rounded-[2px] bg-[#F8F9FA] border border-[#E5E7EB] hover:bg-[#F4F4F5] hover:border-[#18181B]/30 transition-colors group"
            >
              <div className="flex items-center gap-2.5">
                <Landmark size={16} className="text-[#18181B]" />
                <span className="text-xs font-bold text-[#18181B] group-hover:text-[#18181B]">
                  Land JV Report
                </span>
              </div>
              <Download size={14} className="text-[#71717A] group-hover:text-[#18181B]" />
            </Link>

            <Link
              href="/dashboard/summary/jv3"
              className="flex items-center justify-between p-3 rounded-[2px] bg-[#F8F9FA] border border-[#E5E7EB] hover:bg-[#F4F4F5] hover:border-[#18181B]/30 transition-colors group"
            >
              <div className="flex items-center gap-2.5">
                <UserRound size={16} className="text-[#18181B]" />
                <span className="text-xs font-bold text-[#18181B] group-hover:text-[#18181B]">
                  Personal Loan Report
                </span>
              </div>
              <Download size={14} className="text-[#71717A] group-hover:text-[#18181B]" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
