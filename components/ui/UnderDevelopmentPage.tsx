'use client'

import React from 'react'
import Link from 'next/link'
import { Hammer, Sparkles, ArrowLeft, ShieldAlert, Lock, Compass } from 'lucide-react'

interface UnderDevelopmentPageProps {
  title?: string
  featureName?: string
  description?: string
  minimal?: boolean
}

export function UnderDevelopmentPage({
  title = 'Module Under Development',
  featureName,
  description = 'This feature or page is being upgraded and is not yet available for your account access. Please contact the Superadmin for more information.',
  minimal = false,
}: UnderDevelopmentPageProps) {
  if (minimal) {
    return (
      <div className="relative overflow-hidden rounded-[2px] border border-[rgba(33,30,23,0.18)] bg-[#FFFEFA] p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[2px] bg-[#B3261E]/10 text-[#B3261E] border border-[#B3261E]/20">
          <Hammer size={20} className="animate-pulse" />
        </div>
        <h3 className="mt-3 text-sm font-cinzel font-bold uppercase tracking-wider text-[#211E17]">
          {featureName ? `Feature "${featureName}" Not Yet Available` : title}
        </h3>
        <p className="mt-1 text-xs text-[#5C564A] max-w-sm mx-auto leading-relaxed">
          {description}
        </p>
      </div>
    )
  }

  return (
    <div className="relative flex min-h-[520px] w-full flex-col items-center justify-center rounded-[2px] border border-[rgba(33,30,23,0.18)] bg-[#FFFEFA] p-8 text-center shadow-xs">
      {/* Background watermark badge */}
      <div className="inline-flex items-center gap-2 rounded-[2px] border border-[#B3261E]/30 bg-[#B3261E]/8 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-[#B3261E]">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#B3261E] opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-[#B3261E]" />
        </span>
        <Hammer size={13} />
        <span>Official Registry Gate &bull; Restricted</span>
      </div>

      {/* Main Registry Seal Box */}
      <div className="relative mt-6 mb-2">
        <div className="flex h-20 w-20 items-center justify-center rounded-[2px] bg-[#211E17] text-[#FAF7F1] border border-[#211E17] shadow-sm">
          <Lock size={32} />
        </div>
        <div className="absolute -bottom-1.5 -right-1.5 flex h-7 w-7 items-center justify-center rounded-[2px] bg-[#B3261E] text-white shadow-xs">
          <Sparkles size={14} />
        </div>
      </div>

      {/* Content */}
      <h2 className="mt-4 text-xl sm:text-2xl font-cinzel font-bold tracking-wider uppercase text-[#211E17]">
        {featureName ? `Module ${featureName}` : title}
      </h2>
      <p className="mt-2.5 max-w-md text-xs sm:text-sm text-[#5C564A] leading-relaxed">
        {description}
      </p>

      {/* Status meta box */}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3 rounded-[2px] border border-[rgba(33,30,23,0.14)] bg-[#FAF7F1] px-4 py-2.5 text-xs text-[#5C564A]">
        <span className="flex items-center gap-1.5 font-medium">
          <ShieldAlert size={14} className="text-[#B3261E]" />
          Access Status: <strong className="text-[#211E17]">Restricted (Role Policy)</strong>
        </span>
        <span className="hidden sm:inline text-[#8C8474]">•</span>
        <span className="flex items-center gap-1.5 font-medium">
          <Compass size={14} className="text-[#211E17]" />
          Record Status: <strong>Archival Preparation</strong>
        </span>
      </div>

      {/* Action Buttons */}
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 rounded-[2px] bg-[#211E17] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#FAF7F1] transition-all duration-200 hover:bg-[#B3261E] active:scale-95"
        >
          <ArrowLeft size={15} />
          Return to Registry
        </Link>
        <Link
          href="/dashboard/fasiliti"
          className="inline-flex items-center gap-2 rounded-[2px] border border-[rgba(33,30,23,0.2)] bg-[#FAF7F1] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#211E17] transition-all duration-200 hover:bg-[#ECE4DA] active:scale-95"
        >
          View Registered Facilities
        </Link>
      </div>
    </div>
  )
}
