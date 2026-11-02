'use client'

import React from 'react'
import { cn } from '@/lib/utils'

export interface LogoBrandProps {
  size?: 'sm' | 'md' | 'lg' | 'xl'
  variant?: 'default' | 'light' | 'dark'
  showText?: boolean
  className?: string
  iconClassName?: string
  textClassName?: string
}

export function LogoBrand({
  size = 'md',
  variant = 'default',
  showText = true,
  className,
  iconClassName,
  textClassName,
}: LogoBrandProps) {
  const sizeMap = {
    sm: {
      box: 'w-6 h-6 rounded-[2px] text-xs',
      text: 'text-xs font-bold tracking-[0.14em]',
    },
    md: {
      box: 'w-7.5 h-7.5 rounded-[2px] text-sm',
      text: 'text-sm font-bold tracking-[0.14em]',
    },
    lg: {
      box: 'w-9 h-9 rounded-[2px] text-base',
      text: 'text-base font-bold tracking-[0.14em]',
    },
    xl: {
      box: 'w-11 h-11 rounded-[2px] text-xl',
      text: 'text-xl font-bold tracking-[0.14em]',
    },
  }

  const variantTextMap = {
    default: 'text-[#211E17]',
    dark: 'text-[#211E17]',
    light: 'text-[#FAF7F1]',
  }

  const currentSize = sizeMap[size] || sizeMap.md
  const currentVariant = variantTextMap[variant] || variantTextMap.default

  return (
    <div className={cn('flex items-center gap-2.5 select-none group', className)}>
      {/* Registry Stamp Brand Icon Box */}
      <div
        className={cn(
          'bg-[#211E17] text-[#FAF7F1] flex items-center justify-center flex-shrink-0 border border-[#211E17] shadow-xs transition-colors duration-200 group-hover:bg-[#B3261E] group-hover:border-[#B3261E]',
          currentSize.box,
          iconClassName
        )}
      >
        <svg width="15" height="15" viewBox="0 0 512 512" fill="none">
          <path d="M256 96 L394 176 V336 L256 416 L118 336 V176 Z" fill="rgba(250,247,241,0.96)" />
          <path d="M256 220 V380" stroke="#211E17" strokeWidth="30" strokeLinecap="square" />
          <path
            d="M178 260 L256 304 L334 260"
            stroke="#211E17"
            strokeWidth="30"
            strokeLinecap="square"
            strokeLinejoin="miter"
            fill="none"
          />
          <path
            d="M190 176 H322"
            stroke="#211E17"
            strokeWidth="26"
            strokeLinecap="square"
            fill="none"
          />
        </svg>
      </div>
      {showText && (
        <span
          className={cn(
            'font-cinzel leading-none font-bold uppercase',
            currentSize.text,
            currentVariant,
            textClassName
          )}
        >
          Traceo
        </span>
      )}
    </div>
  )
}

export default LogoBrand
