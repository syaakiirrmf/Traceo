import React from 'react'

type PageSkeletonVariant = 'table' | 'cards' | 'form' | 'detail' | 'chat'

interface PageSkeletonProps {
  variant?: PageSkeletonVariant
  rows?: number
}

function Bar({ className }: { className: string }) {
  return <div className={`rounded-lg bg-[var(--color-surface-raised)] animate-pulse ${className}`} />
}

function Header() {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--color-border)] pb-4">
      <div className="space-y-2">
        <Bar className="h-3 w-28" />
        <Bar className="h-7 w-56" />
        <Bar className="h-3 w-72 max-w-full" />
      </div>
      <Bar className="h-9 w-36" />
    </div>
  )
}

export function PageSkeleton({ variant = 'table', rows = 6 }: PageSkeletonProps) {
  return (
    <div className="min-w-0 max-w-[1600px] space-y-5">
      <Header />

      {variant === 'cards' && (
        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="p-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] space-y-3"
            >
              <Bar className="h-3 w-24" />
              <Bar className="h-8 w-36" />
              <Bar className="h-3 w-28" />
            </div>
          ))}
        </div>
      )}

      {variant === 'form' && (
        <div className="rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-5 sm:p-6 space-y-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <Bar className="h-3 w-32" />
              <Bar className="h-10 w-full" />
            </div>
          ))}
          <Bar className="h-10 w-32" />
        </div>
      )}

      {variant === 'detail' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="p-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] space-y-3"
              >
                <Bar className="h-3 w-24" />
                <Bar className="h-7 w-32" />
              </div>
            ))}
          </div>
          <div className="rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-5 space-y-3">
            <Bar className="h-4 w-40" />
            {Array.from({ length: 4 }).map((_, i) => (
              <Bar key={i} className="h-12 w-full" />
            ))}
          </div>
        </>
      )}

      {variant === 'chat' && (
        <div className="rounded-2xl bg-[var(--color-surface)] border border-[var(--color-border)] p-4 sm:p-6 space-y-4 min-h-[60vh]">
          {Array.from({ length: 4 }).map((_, i) => (
            <Bar
              key={i}
              className={`h-16 ${i % 2 === 0 ? 'w-2/3' : 'w-1/2 ml-auto'}`}
            />
          ))}
          <Bar className="h-12 w-full mt-auto" />
        </div>
      )}

      {(variant === 'table' || variant === 'cards') && (
        <div className="rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] overflow-hidden">
          <div className="border-b border-[var(--color-border)] bg-[var(--color-surface-raised)] px-4 py-3 flex gap-6">
            {[40, 120, 90, 80, 60].map((w, i) => (
              <div
                key={i}
                className="h-3 rounded bg-[var(--color-border)] animate-pulse"
                style={{ width: w }}
              />
            ))}
          </div>
          {Array.from({ length: rows }).map((_, i) => (
            <div
              key={i}
              className="px-4 py-4 border-b border-[var(--color-border)] last:border-0 flex items-center gap-6"
            >
              <Bar className="h-4 w-16" />
              <Bar className="h-4 flex-1" />
              <Bar className="h-4 w-24" />
              <Bar className="h-5 w-20" />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
