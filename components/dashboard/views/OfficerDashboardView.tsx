'use client'

import React from 'react'
import Link from 'next/link'
import {
  Plus,
  Clock,
  Building2,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Sparkles,
  ArrowRight,
  UserCheck,
  Calendar,
} from 'lucide-react'
import { formatCurrency } from '@/lib/utils'
import { effectiveArrears } from '@/lib/arrears'
import { DashboardTypeTabs } from '@/components/dashboard/DashboardTypeTabs'
import type { User } from '@/types'

export interface OfficerDashboardViewProps {
  user: User
  assignedFasiliti: Array<{
    id: string
    kod_rujukan: string
    nama_peminjam: string
    kategori: string
    pembiaya_modal?: string
    jumlah_pembiayaan: number
    jumlah_tunggakan_semasa: number
    jumlah_waive_md?: number | null
    status_fasiliti: string
    dicipta_pada?: string
    dikemaskini_pada?: string | null
  }>
  recentSusulan: Array<{
    id: string
    fasiliti_id: string
    tarikh_susulan: string
    catatan: string
    status_kelulusan?: 'menunggu' | 'diluluskan' | 'ditolak' | null
    kod_rujukan?: string
    nama_peminjam?: string
  }>
}

const APPROVAL_STYLES = {
  menunggu: 'bg-[#FFFBEB] text-[#D97706] border-[#FDE68A]',
  diluluskan: 'bg-[#F0FDF4] text-[#16A34A] border-[#BBF7D0]',
  ditolak: 'bg-[#FEF2F2] text-[#B3261E] border-[#FECACA]',
} as const

const APPROVAL_LABELS = {
  menunggu: 'Pending',
  diluluskan: 'Approved',
  ditolak: 'Rejected',
} as const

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

export function OfficerDashboardView({
  user,
  assignedFasiliti,
  recentSusulan,
}: OfficerDashboardViewProps) {
  const overdueCount = assignedFasiliti.filter(
    (f) => f.status_fasiliti === 'tertunggak' || f.status_fasiliti === 'tindakan_guaman'
  ).length
  const totalArrears = assignedFasiliti.reduce((s, f) => s + effectiveArrears(f), 0)

  return (
    <div className="registry-dashboard">
      {/* Header */}
      <div className="registry-heading">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[2px] text-[11.5px] font-bold border border-[#E5E7EB] bg-[#F8F9FA] text-[#18181B]">
              <UserCheck size={12} />
              Officer Workspace &bull; Personal Assignment
            </span>
          </div>
          <h1 className="text-xl font-[family-name:var(--font-archivo)] font-black leading-tight tracking-tight text-[#18181B]">
            Officer Workspace
          </h1>
          <p className="text-xs text-[#71717A] mt-1">
            Welcome, <span className="font-semibold text-[#18181B]">{user.nama}</span>. Here are
            your list of facilities and follow-up assignments.
          </p>
        </div>

        {/* Quick Officer Actions */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <Link
            href="/dashboard/assistant"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[2px] border border-[#E5E7EB] bg-[#F8F9FA] text-xs font-bold text-[#18181B] hover:bg-[#18181B] hover:text-white transition-all duration-200"
          >
            <Sparkles size={14} />
            Ask @syaakiirr
          </Link>
          <Link
            href="/dashboard/fasiliti"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[2px] bg-[#18181B] text-white text-xs font-bold hover:bg-[#B3261E] transition-all duration-200 font-[family-name:var(--font-archivo)]"
          >
            <Building2 size={14} />
            View Assigned Facilities ({assignedFasiliti.length})
          </Link>
        </div>
      </div>

      <DashboardTypeTabs />

      {/* Officer Personal KPI Cards */}
      <div className="registry-kpi-grid registry-kpi-3">
        {/* Assigned Facilities */}
        <div className="p-6 rounded-[2px] bg-white border border-[#E5E7EB] relative overflow-hidden text-left w-full">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#71717A]">
              Assigned Facilities
            </span>
            <div className="w-9 h-9 rounded-[2px] bg-[#18181B]/10 text-[#18181B] flex items-center justify-center">
              <Building2 size={18} />
            </div>
          </div>
          <p className="text-[clamp(1.4rem,1.1rem+2.5vw,1.875rem)] font-[family-name:var(--font-archivo)] font-black tabular-nums leading-none break-words min-w-0 text-[#18181B] tracking-tight">
            {assignedFasiliti.length}
          </p>
          <p className="text-xs text-[#71717A] mt-1">
            Facilities under your supervision
          </p>
        </div>

        {/* Needing Follow-up */}
        <div className="p-6 rounded-[2px] bg-white border border-[#E5E7EB] relative overflow-hidden text-left w-full">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#71717A]">
              Overdue / Attention Needing
            </span>
            <div className="w-9 h-9 rounded-[2px] bg-[#FFFBEB] text-[#D97706] flex items-center justify-center">
              <AlertTriangle size={18} />
            </div>
          </div>
          <p className="text-[clamp(1.4rem,1.1rem+2.5vw,1.875rem)] font-[family-name:var(--font-archivo)] font-black tabular-nums leading-none break-words min-w-0 text-[#D97706] tracking-tight">
            {overdueCount}
          </p>
          <p className="text-xs text-[#71717A] mt-1">
            Total arrears:{' '}
            <span className="font-bold text-[#18181B]">{formatCurrency(totalArrears)}</span>
          </p>
        </div>

        {/* My Recent Entries */}
        <div className="p-6 rounded-[2px] bg-white border border-[#E5E7EB] relative overflow-hidden text-left w-full">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#71717A]">
              Follow-ups Logged
            </span>
            <div className="w-9 h-9 rounded-[2px] bg-[#F0FDF4] text-[#16A34A] flex items-center justify-center">
              <CheckCircle2 size={18} />
            </div>
          </div>
          <p className="text-[clamp(1.4rem,1.1rem+2.5vw,1.875rem)] font-[family-name:var(--font-archivo)] font-black tabular-nums leading-none break-words min-w-0 text-[#18181B] tracking-tight">
            {recentSusulan.length}
          </p>
          <p className="text-xs text-[#71717A] mt-1">Follow-up records you recently updated</p>
        </div>
      </div>

      {/* Main Content Grid: Assigned Facilities Cards + Recent Timeline */}
      <div className="registry-role-layout">
        {/* Left 2 Cols: Assigned Facilities Cards */}
        <div className="registry-role-main space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-[family-name:var(--font-archivo)] font-bold text-[#18181B] flex items-center gap-2">
              <Building2 size={18} className="text-[#18181B]" />
              Assigned Facilities ({assignedFasiliti.length})
            </h2>
            <Link
              href="/dashboard/fasiliti"
              className="text-xs font-bold text-[#18181B] hover:text-[#B3261E] transition-colors"
            >
              View All Facilities &rarr;
            </Link>
          </div>

          {assignedFasiliti.length === 0 ? (
            <div className="p-12 text-center rounded-[2px] bg-white border border-[#E5E7EB]">
              <ClipboardCheck size={32} className="mx-auto mb-3 text-[#71717A] opacity-60" />
              <p className="text-sm font-bold text-[#18181B]">No Assigned Facilities</p>
              <p className="text-xs text-[#71717A] mt-1 max-w-sm mx-auto">
                No facilities have been assigned to your supervision yet.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {assignedFasiliti.map((f) => (
                <div
                  key={f.id}
                  className="p-6 rounded-[2px] bg-white border border-[#E5E7EB] hover:border-[#18181B]/40 transition-all duration-200 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="font-[family-name:var(--font-archivo)] text-xs font-bold text-[#18181B] bg-[#F8F9FA] px-2.5 py-0.5 rounded-[2px] border border-[#E5E7EB]">
                        {f.kod_rujukan}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-[2px] text-[11px] font-bold border ${
                          STATUS_STYLES[f.status_fasiliti as keyof typeof STATUS_STYLES] ||
                          'bg-[#F8F9FA] text-[#71717A]'
                        }`}
                      >
                        {STATUS_LABELS[f.status_fasiliti as keyof typeof STATUS_LABELS] ||
                          f.status_fasiliti}
                      </span>
                    </div>

                    <h3 className="font-[family-name:var(--font-archivo)] font-bold text-base text-[#18181B] leading-snug">
                      {f.nama_peminjam}
                    </h3>
                    <p className="text-xs text-[#71717A] mt-1">
                      Financing:{' '}
                      <span className="font-medium text-[#18181B]">
                        {formatCurrency(f.jumlah_pembiayaan)}
                      </span>
                    </p>

                    {effectiveArrears(f) > 0 && (
                      <p className="text-xs font-bold text-[#B3261E] mt-2 bg-[#FEF2F2] px-2.5 py-1 rounded-[2px] inline-block border border-[#B3261E]/20">
                        Arrears: {formatCurrency(effectiveArrears(f))}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#E5E7EB] flex items-center justify-between gap-2">
                    <Link
                      href={`/dashboard/fasiliti/${f.id}`}
                      className="text-xs font-bold text-[#71717A] hover:text-[#18181B] transition-colors"
                    >
                      Details <ArrowRight size={13} className="inline-block" aria-hidden />
                    </Link>
                    <Link
                      href={`/dashboard/fasiliti/${f.id}/susulan/tambah`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] bg-[#18181B] text-white text-xs font-bold hover:bg-[#B3261E] transition-colors"
                    >
                      <Plus size={13} /> Log Follow-up
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right 1 Col: Recent Susulan Activity Timeline */}
        <div className="space-y-4">
          <h2 className="text-lg font-[family-name:var(--font-archivo)] font-bold text-[#18181B] flex items-center gap-2">
            <Clock size={18} className="text-[#18181B]" />
            My Recent Follow-up Entries
          </h2>

          <div className="p-6 rounded-[2px] bg-white border border-[#E5E7EB] space-y-5">
            {recentSusulan.length === 0 ? (
              <p className="text-xs text-[#71717A] text-center py-6">
                No follow-up records have been logged by you yet.
              </p>
            ) : (
              recentSusulan.map((s) => (
                <div
                  key={s.id}
                  className="pb-3 border-b border-[#E5E7EB] last:border-b-0 last:pb-0 space-y-1"
                >
                  <div className="flex items-center justify-between text-xs text-[#71717A]">
                    <span className="font-[family-name:var(--font-archivo)] font-bold text-[#18181B]">
                      {s.kod_rujukan || 'JV'}
                    </span>
                    <span className="flex items-center gap-1 text-[11px] text-[#71717A]">
                      <Calendar size={11} /> {s.tarikh_susulan}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-bold text-[#18181B]">{s.nama_peminjam}</p>
                    {s.status_kelulusan && (
                      <span
                        className={`px-2 py-0.5 rounded-[2px] text-[10px] font-bold border ${
                          APPROVAL_STYLES[s.status_kelulusan] || 'bg-[#F8F9FA] text-[#71717A]'
                        }`}
                      >
                        {APPROVAL_LABELS[s.status_kelulusan] || s.status_kelulusan}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#71717A] line-clamp-2 leading-relaxed bg-[#F8F9FA] p-2 rounded-[2px] border border-[#E5E7EB]">
                    {s.catatan}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
