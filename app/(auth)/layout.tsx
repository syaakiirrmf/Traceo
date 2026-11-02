import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft, Building2, FileText, MapPinned, Stamp, Wallet } from 'lucide-react'
import styles from './auth.module.css'

export const metadata: Metadata = { title: 'Sign In' }

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link href="/" className={styles.brand} aria-label="Traceo home">
          <span className={styles.brandMark}><Stamp size={20} strokeWidth={1.6} aria-hidden /></span>
          <span>TRACEO</span>
        </Link>
        <Link href="/" className={styles.backLink}>
          <ArrowLeft size={15} aria-hidden /> Back to home
        </Link>
      </header>

      <main className={styles.main}>
        <section className={styles.introduction} aria-labelledby="registry-heading">
          <h2 id="registry-heading" className={styles.display}>
            Log the visit.<br /><span>Keep the<br />record.</span>
          </h2>
          <p className={styles.description}>
            Log monitoring visits, track account statuses, and generate reports across all JV categories.
          </p>
          <div className={styles.categories} aria-label="Facility categories">
            <div><Building2 size={18} strokeWidth={1.5} aria-hidden /><span>Company JV</span><span>JV1</span></div>
            <div><MapPinned size={18} strokeWidth={1.5} aria-hidden /><span>Land JV</span><span>JV2</span></div>
            <div><Wallet size={18} strokeWidth={1.5} aria-hidden /><span>Individual Loan</span><span>JV3</span></div>
          </div>
          <p className={styles.reportNote}>
            <FileText size={16} strokeWidth={1.5} aria-hidden />
            Follow-up records. Photo evidence. Word &amp; PDF reports.
          </p>
        </section>
        <div className={styles.formColumn}>{children}</div>
      </main>

      <footer className={styles.footer}>
        <span>&copy; 2026 Traceo. Internal System.</span>
        <span>Created by <strong>@syaakiirr</strong></span>
      </footer>
    </div>
  )
}
