'use client'

import Link from 'next/link'
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Database,
  Sigma,
  XCircle,
} from 'lucide-react'
import { Modal } from '@/components/ui/modal'
import type { MetricInsight } from '@/lib/dashboard-lineage'

/**
 * Modal "mana datangnya angka ni + valid ke tak".
 * Dibuka bila mana-mana nilai dashboard diklik.
 */
export function MetricInsightModal({
  insight,
  onClose,
}: {
  insight: MetricInsight | null
  onClose: () => void
}) {
  return (
    <Modal
      open={!!insight}
      onClose={onClose}
      title={insight?.title ?? ''}
      description={insight ? `${insight.value} · click any dashboard value to audit` : undefined}
      icon={<Database size={18} />}
      maxWidth="max-w-lg"
      footer={
        insight ? (
          <>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-xs font-bold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors min-h-[44px]"
            >
              Close
            </button>
            {insight.drillHref && (
              <Link
                href={insight.drillHref}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--color-brand)] text-white text-xs font-bold hover:opacity-90 transition-opacity min-h-[44px]"
              >
                {insight.drillLabel ?? 'View full list'}
                <ArrowUpRight size={14} />
              </Link>
            )}
          </>
        ) : undefined
      }
    >
      {insight && (
        <div className="space-y-4 text-sm">
          {/* Status validiti */}
          <div
            className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs font-semibold ${
              insight.valid
                ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-500/5 border-rose-500/20 text-rose-700 dark:text-rose-300'
            }`}
          >
            {insight.valid ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
            <span>
              {insight.valid
                ? 'Verified — no critical errors in this scope'
                : 'Needs review — there are critical errors, see below'}
            </span>
          </div>

          {/* Formula */}
          <div className="space-y-1.5">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-tertiary)]">
              <Sigma size={12} /> How it is calculated
            </p>
            <p className="p-3 rounded-xl bg-[var(--color-surface-raised)] border border-[var(--color-border)] font-mono text-xs leading-relaxed text-[var(--color-text-primary)]">
              {insight.formula}
            </p>
          </div>

          {/* Sumber */}
          <div className="space-y-1.5">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-tertiary)]">
              <Database size={12} /> Data source
            </p>
            <div className="p-3 rounded-xl border border-[var(--color-border)] text-xs space-y-1.5">
              <p className="font-mono text-[var(--color-text-primary)]">{insight.source}</p>
              <p className="text-[var(--color-text-secondary)]">{insight.filter}</p>
              <p className="text-[var(--color-text-secondary)]">
                Records involved:{' '}
                <span className="font-bold text-[var(--color-text-primary)]">
                  {insight.recordCount}
                </span>
                {insight.lastUpdated && (
                  <>
                    {' '}· Last updated:{' '}
                    <span className="font-semibold text-[var(--color-text-primary)]">
                      {insight.lastUpdated}
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>

          {/* Breakdown */}
          {insight.breakdown.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-tertiary)]">
                {insight.breakdownLabel}
              </p>
              <div className="divide-y divide-[var(--color-border)] rounded-xl border border-[var(--color-border)] overflow-hidden">
                {insight.breakdown.map((row, i) =>
                  row.href ? (
                    <Link
                      key={i}
                      href={row.href}
                      className="flex items-center justify-between gap-3 px-3 py-2 text-xs hover:bg-[var(--color-surface-raised)] transition-colors group"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-[var(--color-text-primary)] group-hover:text-[var(--color-brand)] group-hover:underline">
                          {row.label}
                        </span>
                        {row.sub && (
                          <span className="block truncate text-[11px] text-[var(--color-text-tertiary)]">
                            {row.sub}
                          </span>
                        )}
                      </span>
                      {row.amount && (
                        <span className="font-mono font-bold text-[var(--color-text-primary)] shrink-0">
                          {row.amount}
                        </span>
                      )}
                    </Link>
                  ) : (
                    <div
                      key={i}
                      className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-[var(--color-text-primary)]">
                        {row.label}
                      </span>
                      {row.amount && (
                        <span className="font-mono font-bold text-[var(--color-text-primary)]">
                          {row.amount}
                        </span>
                      )}
                    </div>
                  )
                )}
              </div>
            </div>
          )}

          {/* Kualiti data */}
          <div className="space-y-1.5">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--color-text-tertiary)]">
              <AlertTriangle size={12} /> Data quality
            </p>
            <div className="space-y-1.5">
              {insight.warnings.map((w, i) => (
                <div
                  key={i}
                  className={`flex items-start gap-2 p-2.5 rounded-xl border text-xs leading-relaxed ${
                    w.level === 'ok'
                      ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                      : w.level === 'error'
                        ? 'bg-rose-500/5 border-rose-500/20 text-rose-700 dark:text-rose-300'
                        : 'bg-amber-500/5 border-amber-500/20 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {w.level === 'ok' ? (
                    <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
                  ) : w.level === 'error' ? (
                    <XCircle size={14} className="mt-0.5 shrink-0" />
                  ) : (
                    <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                  )}
                  <span>{w.message}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </Modal>
  )
}
