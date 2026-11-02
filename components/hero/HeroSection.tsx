'use client'

/* DIRECTION CONTRACT for this landing lives in the surface brief:
   .impeccable/surfaces/app-page-tsx.md ("Dokumen Registry" world, DESIGN.md
   landing layer). The whole page except the footer is in-world; the hero is
   the live register form ("rekod berjalan"). Do not duplicate the contract
   here. */


import Link from 'next/link'
import Image from 'next/image'
import { useEffect, useRef, useState, ViewTransition } from 'react'
import { motion, animate } from 'motion/react'
import { ArrowUpRight, ArrowRight, Check, Mail, Send, Stamp, Database, Code2, Cloud, CloudUpload, Search, MapPinned, Globe, BriefcaseBusiness, MessageCircle, Fingerprint, CircleDot, Radio, Clock3 } from 'lucide-react'

/* ─────────────────────────────────────────────────────────────────────────────
   Design Tokens
───────────────────────────────────────────────────────────────────────────── */
const C = {
  bg: '#FFFFFF',
  bgAlt: '#F4F6FF',
  bgAlt2: '#F8F9FF',
  text: '#0D0E14',
  textSub: '#6B7287',
  textMuted: '#9CA3AF',
  brand: '#0066FF',
  brandHover: '#0048CC',
  brandSubtle: '#EBF2FF',
  border: 'rgba(0,0,0,0.07)',
  borderMid: 'rgba(0,0,0,0.12)',
  dark: '#060618',
  darkAlt: '#0A0A22',
}

// Module-level font strings (shared by all sub-components)
const FU = "'Fustat', system-ui, sans-serif"
const DM = "'DM Sans', system-ui, sans-serif"

/* ─────────────────────────────────────────────────────────────────────────────
   Registry (landing) world tokens — DESIGN.md "Landing (Persuade) layer".
   Cadastral geran world: paper ground, engraved caps, ruled ink, seal red.
───────────────────────────────────────────────────────────────────────────── */
const R = {
  paper: '#FAF7F1',
  folio: '#FFFFFF',
  ink: '#211E17',
  inkSub: '#565042',
  seal: '#B3261E',
  brand: '#0066FF',
  rule: 'rgba(33,30,23,0.16)',
  ruleFaint: 'rgba(33,30,23,0.09)',
}
const FD = 'var(--font-cinzel), Georgia, serif'
const FB = 'var(--font-archivo), system-ui, sans-serif'

const refCode: React.CSSProperties = {
  fontFamily: FB,
  fontSize: 10,
  fontWeight: 600,
  letterSpacing: '0.1em',
  textTransform: 'uppercase',
}

/* Double-ruled folio card — machined document frame */
function Folio({
  children,
  className,
  style,
  cornerLeft,
  cornerRight,
}: {
  children: React.ReactNode
  className?: string
  style?: React.CSSProperties
  cornerLeft?: string
  cornerRight?: string
}) {
  return (
    <div
      className={className}
      style={{
        position: 'relative',
        background: R.folio,
        border: `1.5px solid ${R.ink}`,
        boxShadow: '0 1px 0 rgba(33,30,23,0.10), 0 18px 44px rgba(33,30,23,0.07)',
        ...style,
      }}
    >
      <div
        aria-hidden
        style={{
          position: 'absolute',
          inset: 4,
          border: `0.5px solid ${R.rule}`,
          pointerEvents: 'none',
        }}
      />
      {cornerLeft && (
        <span
          aria-hidden
          style={{ ...refCode, position: 'absolute', top: 13, left: 20, color: R.seal }}
        >
          {cornerLeft}
        </span>
      )}
      {cornerRight && (
        <span
          aria-hidden
          style={{ ...refCode, position: 'absolute', top: 13, right: 20, color: R.inkSub }}
        >
          {cornerRight}
        </span>
      )}
      {children}
    </div>
  )
}

/* Ledger row with dotted leader — label ⋯ value */
function LedgerRow({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'baseline',
        gap: 10,
        paddingTop: 10,
        paddingBottom: 10,
        borderBottom: `0.5px solid ${R.ruleFaint}`,
      }}
    >
      <span style={{ ...refCode, color: R.inkSub, flexShrink: 0 }}>{label}</span>
      <span
        aria-hidden
        style={{
          flex: 1,
          borderBottom: `1px dotted ${R.rule}`,
          transform: 'translateY(-3px)',
        }}
      />
      <span
        style={{
          fontSize: 13,
          fontWeight: 600,
          color: R.ink,
          fontVariantNumeric: 'tabular-nums',
          flexShrink: 0,
        }}
      >
        {value}
      </span>
    </div>
  )
}

/* Signature moment — wet rubber stamp landing as record is filed */
function DirekodStamp() {
  const today = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date())
  return (
    <motion.div
      aria-hidden
      initial={{ opacity: 0, scale: 1.7, filter: 'blur(6px)' }}
      whileInView={{ opacity: 0.92, scale: 1, filter: 'blur(0px)' }}
      viewport={{ once: true, amount: 0.5 }}
      transition={{ duration: 0.45, delay: 0.5, ease: [0.16, 1, 0.3, 1] }}
      style={{ pointerEvents: 'none' }}
    >
      <div
        style={{
          position: 'relative',
          transform: 'rotate(-8deg)',
          border: `2.5px solid ${R.seal}`,
          padding: '12px 22px 11px',
          mixBlendMode: 'multiply',
        }}
      >
        <div
          aria-hidden
          style={{
            position: 'absolute',
            inset: 3,
            border: `1px solid ${R.seal}`,
          }}
        />
        <div
          style={{
            fontFamily: FD,
            fontSize: 22,
            fontWeight: 900,
            letterSpacing: '0.22em',
            color: R.seal,
            lineHeight: 1,
          }}
        >
          DIREKOD
        </div>
        <div
          style={{
            ...refCode,
            fontSize: 8,
            letterSpacing: '0.16em',
            color: R.seal,
            marginTop: 7,
            textAlign: 'center',
          }}
          suppressHydrationWarning
        >
          TRACEO · {today}
        </div>
      </div>
    </motion.div>
  )
}

/* ─────────────────────────────────────────────────────────────────────────────
   Scroll Reveal
───────────────────────────────────────────────────────────────────────────── */
function useScrollReveal() {
  useEffect(() => {
    const t = setTimeout(() => {
      const io = new IntersectionObserver(
        (entries) =>
          entries.forEach((e) => {
            if (e.isIntersecting) {
              e.target.classList.add('in-view')
              io.unobserve(e.target)
            }
          }),
        { threshold: 0.07, rootMargin: '0px 0px -40px 0px' }
      )
      document.querySelectorAll('[data-animate]').forEach((el) => io.observe(el))
      return () => io.disconnect()
    }, 100)
    return () => clearTimeout(t)
  }, [])
}

type AS = React.CSSProperties & { '--stagger'?: string }
const s = (ms: number): AS => ({ '--stagger': `${ms}ms` }) as AS

/* ─────────────────────────────────────────────────────────────────────────────
   Sub-components
───────────────────────────────────────────────────────────────────────────── */

function FeatureRow({
  num,
  title,
  desc,
  delay = 0,
}: {
  num: string
  title: string
  desc: string
  delay?: number
}) {
  return (
    <div
      data-animate
      style={{ ...s(delay) }}
      className="group grid cursor-default gap-5 py-4 transition-colors duration-200 sm:grid-cols-[56px_1fr]"
      onMouseEnter={(e) => {
        e.currentTarget.style.background = 'rgba(30,64,175,0.035)'
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = 'transparent'
      }}
    >
      <span
        style={{
          fontFamily: FD,
          fontSize: 24,
          fontWeight: 900,
          color: R.seal,
          letterSpacing: '0.05em',
          lineHeight: 1.15,
          paddingTop: 2,
        }}
      >
        {num}
      </span>
      <div>
        <h3
          style={{
            fontFamily: FB,
            fontSize: 19,
            fontWeight: 700,
            color: R.ink,
            marginBottom: 7,
            letterSpacing: '-0.01em',
          }}
        >
          {title}
        </h3>
        <p
          style={{
            fontSize: 14.5,
            lineHeight: 1.7,
            color: R.inkSub,
            maxWidth: 560,
          }}
        >
          {desc}
        </p>
      </div>
    </div>
  )
}

function ContactRow({
  icon,
  title,
  value,
  href,
}: {
  icon: React.ReactNode
  title: string
  value: string
  href: string
}) {
  return (
    <a
      href={href}
      className="group flex items-center gap-4 py-5 transition-colors duration-200"
      style={{
        textDecoration: 'none',
        color: R.ink,
        borderBottom: `0.5px solid ${R.rule}`,
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.color = R.seal
        e.currentTarget.style.background = 'rgba(30,64,175,0.035)'
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.color = R.ink
        e.currentTarget.style.background = 'transparent'
      }}
    >
      <span
        style={{
          color: R.inkSub,
          flexShrink: 0,
          display: 'flex',
          transition: 'color 0.2s',
        }}
      >
        {icon}
      </span>
      <span className="min-w-0">
        <span
          style={{
            display: 'block',
            ...refCode,
            color: R.inkSub,
            marginBottom: 3,
            transition: 'color 0.2s',
          }}
        >
          {title}
        </span>
        <span
          style={{
            display: 'block',
            fontFamily: FB,
            fontSize: 15.5,
            fontWeight: 600,
          }}
        >
          {value}
        </span>
      </span>
      <ArrowUpRight
        size={16}
        className="ml-auto shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
        style={{ color: R.seal }}
      />
    </a>
  )
}

/* Live register — the hero demonstrates the registry writing itself.
   Entries cycle real reference codes (JV/JVT/PL); newest row gets the
   DIREKOD stamp; index counts up. Demonstration feed, not live data. */
const REGISTER_ENTRIES = [
  { ref: 'JV-004', cat: 'JV1 · COMPANY FACILITY', status: 'AKTIF', time: '09:41' },
  { ref: 'JVT-001', cat: 'JV2 · LAND', status: 'AKTIF', time: '09:27' },
  { ref: 'PL-006', cat: 'JV3 · INDIVIDUAL LOAN', status: 'TERTUNGGAK', time: '09:12' },
  { ref: 'JV-007', cat: 'JV1 · COMPANY FACILITY', status: 'AKTIF', time: '08:58' },
  { ref: 'JVT-008', cat: 'JV2 · LAND', status: 'TERTUNGGAK', time: '08:47' },
  { ref: 'PL-012', cat: 'JV3 · INDIVIDUAL LOAN', status: 'AKTIF', time: '08:31' },
  { ref: 'JV-001', cat: 'JV1 · COMPANY FACILITY', status: 'AKTIF', time: '08:15' },
  { ref: 'PL-019', cat: 'JV3 · INDIVIDUAL LOAN', status: 'AKTIF', time: '07:59' },
]

const ROW_H = 37

function CountUp({ to, delay = 0.6, duration = 2.2 }: { to: number; delay?: number; duration?: number }) {
  const [v, setV] = useState(0)
  useEffect(() => {
    const controls = animate(0, to, {
      delay,
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (x) => setV(Math.round(x)),
    })
    return () => controls.stop()
  }, [to, delay, duration])
  return <span suppressHydrationWarning>{v}</span>
}

function MiniStamp() {
  return (
    <span
      aria-hidden
      className="registry-stamp"
      style={{
        position: 'absolute',
        right: 64,
        top: '50%',
        marginTop: -11,
        border: `1.5px solid ${R.seal}`,
        padding: '3px 8px 2px',
        fontFamily: FD,
        fontSize: 9,
        fontWeight: 900,
        letterSpacing: '0.2em',
        color: R.seal,
        mixBlendMode: 'multiply',
        whiteSpace: 'nowrap',
        pointerEvents: 'none',
      }}
    >
      DIREKOD
    </span>
  )
}

function RegisterRow({
  entry,
  isNew,
  seq,
  time,
}: {
  entry: (typeof REGISTER_ENTRIES)[number]
  isNew: boolean
  seq: number
  time: string
}) {
  return (
    <div
      style={{
        position: 'relative',
        display: 'grid',
        gridTemplateColumns: '44px 92px 1fr auto',
        alignItems: 'center',
        gap: 12,
        height: ROW_H,
        borderBottom: `0.5px solid ${R.ruleFaint}`,
        background: isNew ? 'rgba(179,38,30,0.04)' : 'transparent',
      }}
    >
      <span
        style={{
          fontFamily: FB,
          fontSize: 11,
          fontWeight: 600,
          color: R.inkSub,
          fontVariantNumeric: 'tabular-nums',
          paddingLeft: 4,
        }}
      >
        {String(seq).padStart(4, '0')}
      </span>
      <span
        style={{
          position: 'relative',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          fontFamily: FB,
          fontSize: 13,
          fontWeight: 800,
          letterSpacing: '0.06em',
          color: R.ink,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        <CircleDot size={12} aria-hidden style={{ color: entry.status === 'TERTUNGGAK' ? R.seal : R.inkSub, flexShrink: 0 }} />
        {entry.ref}
      </span>
      <span style={{ ...refCode, color: R.inkSub, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {entry.cat}
      </span>
      <span
        suppressHydrationWarning
        style={{
          fontFamily: FB,
          fontSize: 11,
          fontWeight: 600,
          color: R.inkSub,
          fontVariantNumeric: 'tabular-nums',
          paddingRight: 4,
        }}
      >
        {time}
      </span>
      {isNew && <MiniStamp />}
    </div>
  )
}

const timeFmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })

type FeedRow = {
  entry: (typeof REGISTER_ENTRIES)[number]
  seq: number
  time: string
}

const SHOWN_ROWS = 5
const FEED_H = ROW_H * SHOWN_ROWS

function seedFeed(): FeedRow[] {
  const now = Date.now()
  return Array.from({ length: SHOWN_ROWS }, (_, i) => ({
    entry: REGISTER_ENTRIES[i],
    seq: 2836 + i + 1,
    time: timeFmt.format(new Date(now - (SHOWN_ROWS - 1 - i) * 150_000)),
  }))
}

function LiveRegister({ loaded }: { loaded: boolean }) {
  const pool = useRef(SHOWN_ROWS)
  const seq = useRef(2836 + SHOWN_ROWS)
  const [rows, setRows] = useState<FeedRow[]>(seedFeed)
  const [offset, setOffset] = useState(0)
  const [snap, setSnap] = useState(false)
  useEffect(() => {
    let resetTimer: ReturnType<typeof setTimeout>
    const iv = setInterval(() => {
      setOffset(-ROW_H)
      resetTimer = setTimeout(() => {
        setRows((prev) => {
          const next = prev.slice(1)
          next.push({
            entry: REGISTER_ENTRIES[pool.current % REGISTER_ENTRIES.length],
            seq: ++seq.current,
            time: timeFmt.format(new Date()),
          })
          pool.current += 1
          return next
        })
        setOffset(0)
        setSnap(true)
        requestAnimationFrame(() => setSnap(false))
      }, 510)
    }, 2300)
    return () => {
      clearInterval(iv)
      clearTimeout(resetTimer)
    }
  }, [])
  return (
    <div
      style={{
        opacity: loaded ? 1 : 0,
        transform: loaded ? 'none' : 'translateY(26px)',
        transition: 'opacity 0.8s 0.5s ease, transform 0.8s 0.5s cubic-bezier(0.16,1,0.3,1)',
      }}
    >
      <Folio cornerLeft="SIRI 2026·A" cornerRight="JILID I" style={{ padding: '24px 18px 14px' }}>
        {/* Register header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
            paddingTop: 6,
            paddingBottom: 13,
            borderBottom: `1.5px solid ${R.ink}`,
            marginBottom: 2,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, minWidth: 0 }}>
            <span
              style={{
                fontFamily: FD,
                fontSize: 16,
                fontWeight: 900,
                letterSpacing: '0.08em',
                color: R.ink,
                lineHeight: 1.2,
                whiteSpace: 'nowrap',
              }}
            >
              LIVE REGISTER
            </span>
            <span style={{ ...refCode, color: R.inkSub, whiteSpace: 'nowrap' }}>FASILITI JV</span>
          </div>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
            <Radio size={13} aria-hidden className="registry-pulse" color={R.seal} />
            <span style={{ ...refCode, fontSize: 9, color: R.seal }}>REKOD LANGSUNG</span>
          </span>
        </div>

        {/* Feed — fixed viewport, whole sheet slides one row per tick */}
        <div style={{ height: FEED_H, overflow: 'hidden' }}>
          <div
            style={{
              transform: `translateY(${offset}px)`,
              transition: snap
                ? 'none'
                : 'transform 0.5s cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            {rows.map((r) => (
              <RegisterRow
                key={r.seq}
                entry={r.entry}
                isNew={r === rows[rows.length - 1]}
                seq={r.seq}
                time={r.time}
              />
            ))}
          </div>
        </div>

        {/* Index footer — counts up once */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, auto)',
            justifyContent: 'space-between',
            gap: 18,
            marginTop: 16,
            paddingTop: 14,
            borderTop: `1.5px solid ${R.ink}`,
            position: 'relative',
          }}
        >
          <div aria-hidden style={{ position: 'absolute', left: 0, right: 0, top: 3, borderTop: `0.5px solid ${R.rule}` }} />
          {[
            { v: 34, label: 'REKOD FASILITI' },
            { v: 10, label: 'LOT TANAH' },
            { v: 31, label: 'SUSULAN DIFILE' },
          ].map((st) => (
            <div key={st.label} style={{ textAlign: 'left' }}>
              <div
                style={{
                  fontFamily: FD,
                  fontSize: 27,
                  fontWeight: 900,
                  color: R.ink,
                  lineHeight: 1,
                  fontVariantNumeric: 'tabular-nums',
                  display: 'inline-block',
                  minWidth: '2.6ch',
                }}
              >
                <CountUp to={st.v} />
              </div>
              <div style={{ ...refCode, fontSize: 8.5, color: R.inkSub, marginTop: 6 }}>{st.label}</div>
            </div>
          ))}
        </div>
      </Folio>
    </div>
  )
}

/* ─────────────────────────────────────────────────────────────────────────────
   Main Component
───────────────────────────────────────────────────────────────────────────── */
export default function HeroSection() {
  const [loaded, setLoaded] = useState(false)
  useScrollReveal()
  useEffect(() => {
    const t = setTimeout(() => setLoaded(true), 60)
    return () => clearTimeout(t)
  }, [])

  return (
    <div id="top" style={{ background: C.bg, color: C.text, fontFamily: DM }}>
            {/* ─────────────────────────────────────────────────────────────────
          NAV — registry masthead: paper band, engraved wordmark, double rule
      ───────────────────────────────────────────────────────────────── */}
      <div
        className="registry-scope sticky top-0 z-50 w-full"
        style={{
          background: 'rgba(250,247,241,0.93)',
          backdropFilter: 'blur(12px) saturate(140%)',
          WebkitBackdropFilter: 'blur(12px) saturate(140%)',
          borderBottom: `1.5px solid ${R.ink}`,
        }}
      >
        <div
          aria-hidden
          style={{ position: 'absolute', left: 0, right: 0, bottom: 4, borderBottom: `0.5px solid ${R.rule}` }}
        />
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 md:px-10" style={{ height: 60 }}>
          <a href="#top" className="flex select-none items-center" style={{ gap: 11, textDecoration: 'none' }}>
            <span
              style={{
                width: 26,
                height: 26,
                borderRadius: 2,
                background: R.ink,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Stamp size={14} color="#FAF7F1" strokeWidth={2.1} aria-hidden />
            </span>
            <span
              style={{
                fontFamily: FD,
                fontSize: 17,
                fontWeight: 900,
                letterSpacing: '0.16em',
                color: R.ink,
                lineHeight: 1,
              }}
            >
              TRACEO
            </span>
          </a>

          <div className="hidden md:flex" style={{ gap: 34 }}>
            {[
              { label: 'Register', href: '#facilities' },
              { label: 'About', href: '#about' },
              { label: 'Features', href: '#features' },
              { label: 'Contact', href: '#contact' },
            ].map((l) => (
              <a
                key={l.label}
                href={l.href}
                style={{
                  fontFamily: FB,
                  fontSize: 11,
                  fontWeight: 600,
                  letterSpacing: '0.14em',
                  textTransform: 'uppercase',
                  color: R.inkSub,
                  textDecoration: 'none',
                  transition: 'color 0.18s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = R.ink
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = R.inkSub
                }}
              >
                {l.label}
              </a>
            ))}
          </div>

          <div className="flex items-center" style={{ gap: 16 }}>
            <span className="hidden lg:block" style={{ ...refCode, color: R.inkSub, letterSpacing: '0.12em' }}>
              TRACEO/JV·MMXXVI
            </span>
            <Link
              href="/login"
              id="nav-get-started"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                height: 36,
                padding: '0 16px',
                borderRadius: 2,
                background: R.ink,
                color: '#fff',
                fontFamily: FB,
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
                textDecoration: 'none',
                boxShadow: '0 2px 10px rgba(33,30,23,0.28)',
                transition: 'background 0.18s, box-shadow 0.18s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = R.seal
                e.currentTarget.style.boxShadow = '0 4px 16px rgba(179,38,30,0.35)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = R.ink
                e.currentTarget.style.boxShadow = '0 2px 10px rgba(33,30,23,0.28)'
              }}
            >
              Get Started <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────────
          HERO — registry first viewport: engraved headline left,
          LIVE REGISTER folio right (rekod berjalan + DIREKOD per row)
      ───────────────────────────────────────────────────────────────── */}
      <ViewTransition enter="hero-enter" default="none">
        <section className="registry-scope relative overflow-hidden" style={{ background: R.paper }}>
          {/* Ruled ledger-paper lines, fading out toward the fold */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage: `repeating-linear-gradient(180deg, transparent 0 54px, ${R.ruleFaint} 54px, ${R.ruleFaint} 55px)`,
              opacity: 0.4,
              maskImage: 'linear-gradient(180deg, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.25) 72%, rgba(0,0,0,0) 96%)',
              WebkitMaskImage:
                'linear-gradient(180deg, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.25) 72%, rgba(0,0,0,0) 96%)',
            }}
          />
          {/* Lucide fingerprint watermark */}
          <Fingerprint strokeWidth={0.6}
            aria-hidden
            className="registry-rotate pointer-events-none absolute"
            style={{
              top: -190,
              right: -220,
              width: 700,
              height: 700,
              color: '#1E40AF', opacity: 0.06,


            }}
          />
          <Fingerprint strokeWidth={0.6}
            aria-hidden
            className="pointer-events-none absolute"
            style={{
              bottom: -260,
              left: -180,
              width: 540,
              height: 540,
              color: '#1E40AF', opacity: 0.06,

            }}
          />

          <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-14 px-5 md:px-10 lg:grid-cols-[1.02fr_0.98fr] lg:gap-20">
            {/* ── LEFT: engraved headline, ledger proofs ── */}
            <div style={{ paddingTop: 'clamp(28px, 4vh, 44px)', paddingBottom: 28 }}>
              <h1
                style={{
                  fontFamily: FD,
                  fontSize: 'clamp(2.3rem, 4.7vw, 4rem)',
                  fontWeight: 900,
                  lineHeight: 1.08,
                  letterSpacing: '0',
                  color: R.ink,
                  textWrap: 'balance',
                  opacity: loaded ? 1 : 0,
                  transform: loaded ? 'none' : 'translateY(24px)',
                  transition:
                    'opacity 0.7s 0.15s ease, transform 0.7s 0.15s cubic-bezier(0.16,1,0.3,1)',
                }}
              >
                LOG THE VISIT.
                <br />
                <span style={{ color: R.seal }}>TRACK THE ACCOUNT.</span>{' '}
                <span style={{ color: R.inkSub }}>EXPORT THE REPORT.</span>
              </h1>

              <p
                style={{
                  fontFamily: FB,
                  fontSize: 16.5,
                  lineHeight: 1.65,
                  color: R.inkSub,
                  maxWidth: 470,
                  marginTop: 22,
                  marginBottom: 34,
                  opacity: loaded ? 1 : 0,
                  transform: loaded ? 'none' : 'translateY(18px)',
                  transition:
                    'opacity 0.7s 0.26s ease, transform 0.7s 0.26s cubic-bezier(0.16,1,0.3,1)',
                }}
              >
                Log monitoring visits, check arrear status, and export Word reports for all three
                JV categories.
              </p>

              {/* CTA row */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 14,
                  opacity: loaded ? 1 : 0,
                  transform: loaded ? 'none' : 'translateY(14px)',
                  transition:
                    'opacity 0.7s 0.38s ease, transform 0.7s 0.38s cubic-bezier(0.16,1,0.3,1)',
                }}
              >
                <Link
                  href="/login"
                  id="hero-get-started"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 10,
                    height: 50,
                    padding: '0 26px',
                    borderRadius: 2,
                    background: R.ink,
                    color: '#fff',
                    fontFamily: FB,
                    fontSize: 13,
                    fontWeight: 700,
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    textDecoration: 'none',
                    boxShadow: '0 3px 14px rgba(33,30,23,0.3)',
                    transition: 'background 0.2s, box-shadow 0.2s, transform 0.2s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = R.seal
                    e.currentTarget.style.transform = 'translateY(-1px)'
                    e.currentTarget.style.boxShadow = '0 8px 22px rgba(179,38,30,0.4)'
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = R.ink
                    e.currentTarget.style.transform = 'none'
                    e.currentTarget.style.boxShadow = '0 3px 14px rgba(33,30,23,0.3)'
                  }}
                >
                  Get Started
                  <ArrowRight size={15} />
                </Link>

                <a
                  href="#about"
                  id="hero-see-how"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 9,
                    height: 50,
                    padding: '0 22px',
                    borderRadius: 2,
                    background: 'transparent',
                    border: `1px solid ${R.rule}`,
                    color: R.ink,
                    fontFamily: FB,
                    fontSize: 12,
                    fontWeight: 600,
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    textDecoration: 'none',
                    transition: 'border-color 0.2s, color 0.2s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = R.seal
                    e.currentTarget.style.color = R.seal
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = R.rule
                    e.currentTarget.style.color = R.ink
                  }}
                >
                  What it does
                  <ArrowRight size={14} />
                </a>
              </div>

              {/* Ledger proof rows */}
              <div
                style={{
                  maxWidth: 440,
                  marginTop: 34,
                  opacity: loaded ? 1 : 0,
                  transition: 'opacity 0.7s 0.55s ease',
                }}
              >
                {[
                  { label: 'REGISTER', value: 'JV1 · JV2 · JV3' },
                  { label: 'EXPORT', value: 'WORD & PDF' },
                  { label: 'ACCESS', value: '3 ROLES · RBAC' },
                ].map((row) => (
                  <LedgerRow key={row.label} label={row.label} value={row.value} />
                ))}
              </div>
            </div>

            {/* ── RIGHT: the register writing itself ── */}
            <div className="relative" style={{ paddingTop: 4, paddingBottom: 20 }}>
              <LiveRegister loaded={loaded} />
            </div>
          </div>
        </section>
      </ViewTransition>


      {/* ═══════════════════════════════════════════════════════════════
          LEDGER LINE — "Powered by" tech stack
      ═══════════════════════════════════════════════════════════════ */}
      <section
        style={{
          background: R.folio,
          borderTop: `1px solid ${R.rule}`,
          borderBottom: `1px solid ${R.rule}`,
        }}
      >
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-6 px-6 py-4 md:py-5">
          <span
            aria-hidden
            data-animate
            style={{ ...s(0), display: 'flex', alignItems: 'center', gap: 18, flexShrink: 0 }}
          >
            <span style={{ ...refCode, color: R.inkSub, letterSpacing: '0.16em' }}>SIRI 01</span>
            <span style={{ width: 72, borderBottom: `1px dotted ${R.rule}` }} />
            <span style={{ ...refCode, color: R.inkSub, letterSpacing: '0.16em' }}>EDISI MMXXVI</span>
          </span>
          <div className="flex flex-wrap items-center gap-x-9 gap-y-3">
            {[
              { name: 'Supabase', slug: 'supabase', icon: Database },
              { name: 'Next.js', slug: 'nextdotjs', icon: Code2 },
              { name: 'AWS', slug: 'aws', icon: Cloud },
              { name: 'Cloudinary', slug: 'cloudinary', icon: CloudUpload },
              { name: 'Google', slug: 'google', icon: Search },
            ].map((logo, i) => (
              <div
                key={logo.slug}
                data-animate
                style={{ ...s(60 + i * 50) }}
                className="flex items-center gap-2 opacity-40 transition-opacity duration-200 hover:opacity-80"
              >
                <logo.icon size={18} strokeWidth={1.8} aria-hidden />
                <span
                  style={{
                    fontFamily: FB,
                    fontSize: 13,
                    fontWeight: 600,
                    color: R.ink,
                    letterSpacing: '0.02em',
                  }}
                >
                  {logo.name}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          REGISTRI FASILITI — cadastral folio world (DESIGN.md landing layer)
      ═══════════════════════════════════════════════════════════════ */}
      <section
        id="facilities"
        className="relative scroll-mt-20 overflow-hidden"
        style={{ background: R.paper, borderBottom: `1px solid ${R.rule}` }}
      >
        {/* Security-print watermarks */}
        <Fingerprint strokeWidth={0.6}
          aria-hidden
          className="pointer-events-none absolute"
          style={{
            top: -140,
            right: -170,
            width: 620,
            height: 620,
            color: '#1E40AF', opacity: 0.06,

          }}
        />
        <Fingerprint strokeWidth={0.6}
          aria-hidden
          className="pointer-events-none absolute"
          style={{
            bottom: -200,
            left: -150,
            width: 540,
            height: 540,
            color: '#1E40AF', opacity: 0.06,

          }}
        />

        <div className="relative mx-auto max-w-6xl px-6 py-10 md:px-10 md:py-14">
          {/* Masthead */}
          <div className="mb-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
            <div style={{ maxWidth: 620 }}>
              <h2
                data-animate
                style={{
                  ...s(0),
                  fontFamily: FD,
                  fontWeight: 900,
                  textTransform: 'uppercase',
                  fontSize: 'clamp(2.1rem, 4.6vw, 3.6rem)',
                  lineHeight: 1.08,
                  letterSpacing: '0.015em',
                  color: R.ink,
                }}
              >
                Three JV types.
                <br />
                <span style={{ color: R.seal }}>One place.</span>
              </h2>
              <p
                data-animate
                style={{
                  ...s(80),
                  color: R.inkSub,
                  fontSize: 15.5,
                  lineHeight: 1.65,
                  maxWidth: 470,
                  marginTop: 18,
                }}
              >
                JV Company, Land, and Individual Loan. Same system, same process, same reports.
              </p>
            </div>
            <div data-animate style={{ ...s(160), paddingBottom: 4 }}>
              <DirekodStamp />
            </div>
          </div>

          {/* Folio registry — Clean, balanced 3-column layout */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {/* JV1 — Corporate Folio */}
            <div data-animate style={{ ...s(0) }}>
              <Folio
                cornerLeft="RUJ. JV-001 – JV-007"
                cornerRight="SIRI 01"
                style={{ height: "100%", display: "flex", flexDirection: "column" }}
              >
                <div className="p-6 md:p-7 flex-1 flex flex-col" style={{ paddingTop: 38 }}>
                  <div style={{ ...refCode, color: R.inkSub, marginBottom: 8 }}>JV Company</div>
                  <div
                    style={{
                      fontFamily: FD,
                      fontSize: 22,
                      fontWeight: 900,
                      color: R.ink,
                      letterSpacing: "0.01em",
                      lineHeight: 1.15,
                      marginBottom: 8,
                    }}
                  >
                    JV1 · Company
                  </div>
                  <p style={{ fontSize: 13, lineHeight: 1.55, color: R.inkSub, marginBottom: 14 }}>
                    Corporate accounts: account status, arrears, and follow-ups.
                  </p>
                  <div style={{ borderTop: `0.5px solid ${R.ruleFaint}`, paddingTop: 10 }}>
                    <LedgerRow label="Account status" value="Tracked" />
                    <LedgerRow label="Arrears" value="Monitored" />
                    <LedgerRow label="Follow-up log" value="Photo + notes" />
                  </div>
                </div>
                {/* Inked column strip */}
                <div
                  style={{
                    borderTop: `0.5px solid ${R.ruleFaint}`,
                    padding: "14px 20px 16px",
                    marginTop: "auto",
                    background: "rgba(33,30,23,0.015)",
                  }}
                >
                  <div
                    className="flex items-end justify-between gap-1.5"
                    style={{ borderBottom: `1px solid ${R.ink}` }}
                  >
                    {[28, 48, 34, 70, 44, 58, 38, 72, 52].map((h, i) => (
                      <div
                        key={i}
                        style={{
                          flex: 1,
                          height: h,
                          background: i === 7 ? R.seal : "rgba(33,30,23,0.82)",
                          borderRadius: "1.5px 1.5px 0 0",
                        }}
                      />
                    ))}
                  </div>
                  <div
                    style={{
                      ...refCode,
                      fontSize: 8,
                      color: R.inkSub,
                      marginTop: 6,
                      display: "flex",
                      justifyContent: "space-between",
                    }}
                  >
                    <span>Rekod akaun</span>
                    <span>Baki semasa</span>
                  </div>
                </div>
              </Folio>
            </div>

            {/* JV2 — Land Folio */}
            <div data-animate style={{ ...s(90) }}>
              <Folio
                cornerLeft="RUJ. JVT-001 – JVT-008"
                cornerRight="SIRI 02"
                style={{ height: "100%", display: "flex", flexDirection: "column" }}
              >
                <div className="p-6 md:p-7 flex-1 flex flex-col" style={{ paddingTop: 38 }}>
                  <div style={{ ...refCode, color: R.inkSub, marginBottom: 8 }}>JV Land</div>
                  <div
                    style={{
                      fontFamily: FD,
                      fontSize: 22,
                      fontWeight: 900,
                      color: R.ink,
                      letterSpacing: "0.01em",
                      lineHeight: 1.15,
                      marginBottom: 8,
                    }}
                  >
                    JV2 · Land
                  </div>
                  <p style={{ fontSize: 13, lineHeight: 1.55, color: R.inkSub, marginBottom: 14 }}>
                    Land financing. Log site visits, track progress, export kronologi.
                  </p>
                  <div style={{ borderTop: `0.5px solid ${R.ruleFaint}`, paddingTop: 10 }}>
                    <LedgerRow label="Site inspection" value="GPS Tagged" />
                    <LedgerRow label="Grant & Lot" value="Registered" />
                    <LedgerRow label="Land valuation" value="RM 5.5M" />
                  </div>
                  <div aria-hidden className="flex items-center gap-2.5 pt-4 mt-auto" style={{ color: R.inkSub }}>
                    <MapPinned size={26} strokeWidth={1.5} color={R.seal} />
                    <span style={refCode}>Lot 65127 · Mukim Tanggul</span>
                  </div>
                </div>
              </Folio>
            </div>

            {/* JV3 — Individual Loan Folio */}
            <div data-animate style={{ ...s(180) }}>
              <Folio
                cornerLeft="RUJ. PL-001 – PL-019"
                cornerRight="SIRI 03"
                style={{ height: "100%", display: "flex", flexDirection: "column" }}
              >
                <Fingerprint
                  strokeWidth={0.6}
                  aria-hidden
                  className="pointer-events-none absolute"
                  style={{
                    right: -40,
                    bottom: -50,
                    width: 180,
                    height: 180,
                    color: "#1E40AF",
                    opacity: 0.05,
                  }}
                />
                <div className="relative p-6 md:p-7 flex-1 flex flex-col" style={{ paddingTop: 38 }}>
                  <div style={{ ...refCode, color: R.inkSub, marginBottom: 8 }}>Individual Loan</div>
                  <div
                    style={{
                      fontFamily: FD,
                      fontSize: 22,
                      fontWeight: 900,
                      color: R.ink,
                      letterSpacing: "0.01em",
                      lineHeight: 1.15,
                      marginBottom: 8,
                    }}
                  >
                    JV3 · Individual
                  </div>
                  <p style={{ fontSize: 13, lineHeight: 1.55, color: R.inkSub, marginBottom: 14 }}>
                    Individual loans. Log visits, monitor status, generate PDF reports.
                  </p>
                  <div style={{ borderTop: `0.5px solid ${R.ruleFaint}`, paddingTop: 10 }}>
                    <LedgerRow label="Personal loan" value="Monitored" />
                    <LedgerRow label="Documentation" value="Verified" />
                    <LedgerRow label="Repayment cycle" value="Active" />
                  </div>
                  <div style={{ marginTop: "auto", paddingTop: 14 }}>
                    <div
                      style={{
                        ...refCode,
                        border: "1.5px solid rgba(179,38,30,0.55)",
                        padding: "6px 10px",
                        color: R.seal,
                        width: "fit-content",
                      }}
                    >
                      PL-001 <ArrowRight size={12} className="inline-block mx-1.5" aria-hidden /> PL-019
                    </div>
                  </div>
                </div>
              </Folio>
            </div>
          </div>

          {/* Registry summary band — full width underneath */}
          <div data-animate style={{ ...s(240), marginTop: 20 }}>
            <Folio>
              <div className="grid grid-cols-2 md:grid-cols-4" style={{ padding: "16px 8px" }}>
                {[
                  { v: "34", l: "Facilities recorded" },
                  { v: "3", l: "JV categories" },
                  { v: "2", l: "Export formats · .docx & PDF" },
                  { v: "3", l: "Access roles · RBAC" },
                ].map((stat, i) => (
                  <div
                    key={stat.l}
                    style={{
                      textAlign: "center",
                      padding: "2px 10px",
                      borderLeft: i > 0 ? `0.5px solid ${R.ruleFaint}` : "none",
                    }}
                  >
                    <div
                      style={{
                        fontFamily: FD,
                        fontSize: 28,
                        fontWeight: 900,
                        color: R.ink,
                        lineHeight: 1,
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {stat.v}
                    </div>
                    <div
                      style={{
                        ...refCode,
                        fontSize: 8.5,
                        color: R.inkSub,
                        marginTop: 6,
                        lineHeight: 1.4,
                      }}
                    >
                      {stat.l}
                    </div>
                  </div>
                ))}
              </div>
            </Folio>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          ABOUT — "Lampiran A" exhibit + text
      ═══════════════════════════════════════════════════════════════ */}
      <section
        id="about"
        className="scroll-mt-20"
        style={{ background: R.paper, borderBottom: `1px solid ${R.rule}` }}
      >
        <div className="mx-auto max-w-6xl px-6 py-10 md:px-10 md:py-14">
          <div className="grid items-center gap-14 lg:grid-cols-2 lg:gap-16">
            {/* Left: text */}
            <div>
              <h2
                data-animate
                style={{
                  ...s(0),
                  fontFamily: FD,
                  fontWeight: 900,
                  textTransform: 'uppercase',
                  fontSize: 'clamp(2rem, 4vw, 3.2rem)',
                  lineHeight: 1.12,
                  letterSpacing: '0.015em',
                  color: R.ink,
                  marginBottom: 20,
                }}
              >
                Log it.
                <br />
                <span style={{ color: R.seal }}>Report it.</span>
              </h2>
              <p
                data-animate
                style={{
                  ...s(80),
                  color: R.inkSub,
                  fontSize: 15.5,
                  lineHeight: 1.7,
                  marginBottom: 26,
                  maxWidth: 460,
                }}
              >
                Log monitoring visits, attach photos, check account status, and export Word reports.
                No file switching.
              </p>

              <div data-animate style={s(160)} className="space-y-3.5">
                {[
                  'All three JV types in one system. No separate files.',
                  'Every visit logged with date, notes, and photos',
                  'Export to Word and PDF directly from logged visits',
                  'Admin, Manager, Follow-up Officer. Each sees only what they need.',
                ].map((item) => (
                  <div
                    key={item}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 12,
                      fontSize: 14,
                      color: R.inkSub,
                      borderBottom: `0.5px solid ${R.ruleFaint}`,
                      paddingBottom: 12,
                    }}
                  >
                    <Check size={14} color={R.seal} strokeWidth={3} style={{ flexShrink: 0, marginTop: 4 }} />
                    <span style={{ maxWidth: 430 }}>{item}</span>
                  </div>
                ))}
              </div>

              <div data-animate style={{ ...s(240), marginTop: 32 }}>
                <Link
                  href="/login"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    fontFamily: FB,
                    fontSize: 12,
                    fontWeight: 700,
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    color: R.ink,
                    textDecoration: 'none',
                    borderBottom: `1px solid ${R.rule}`,
                    paddingBottom: 3,
                    transition: 'color 0.2s, border-color 0.2s',
                  }}
                >
                  Get Started <ArrowRight size={14} />
                </Link>
              </div>
            </div>

            <figure data-animate style={s(120)} className="min-w-0">
              <a href="/hero/traceo-dashboard-preview.png" target="_blank" rel="noreferrer" aria-label="View Traceo dashboard screenshot at full size (opens in a new tab)" className="block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#211E17]" style={{ border: `1px solid ${R.ink}`, padding: 6, background: R.folio }}>
                <Image
                  src="/hero/traceo-dashboard-preview.png"
                  alt="Traceo Executive Dashboard showing facility categories, financing totals, arrears and portfolio indicators."
                  width={1440}
                  height={900}
                  sizes="(max-width: 1023px) calc(100vw - 48px), 560px"
                  className="h-auto w-full"
                />
              </a>
              <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-2" style={{ fontFamily: FB, fontSize: 11, color: R.inkSub }}>
                <span className="inline-flex items-center gap-1.5">Traceo · Executive Dashboard <ArrowUpRight size={12} aria-hidden /></span>
                <span>Executive Overview</span>
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          FEATURES — Numbered register (not card grid)
      ═══════════════════════════════════════════════════════════════ */}
      <section
        id="features"
        className="relative scroll-mt-20 overflow-hidden"
        style={{ background: R.paper, borderBottom: `1px solid ${R.rule}` }}
      >
        <Fingerprint strokeWidth={0.6}
          aria-hidden
          className="pointer-events-none absolute"
          style={{
            top: 60,
            right: -190,
            width: 500,
            height: 500,
            color: '#1E40AF', opacity: 0.06,


          }}
        />
        <div className="relative mx-auto max-w-6xl px-6 py-10 md:px-10 md:py-14">
          <div className="grid gap-16 lg:grid-cols-[340px_1fr]">
            {/* Left sticky header */}
            <div className="lg:sticky" style={{ top: 100, alignSelf: 'start' }}>
              <h2
                data-animate
                style={{
                  ...s(0),
                  fontFamily: FD,
                  fontWeight: 900,
                  textTransform: 'uppercase',
                  fontSize: 'clamp(1.9rem, 3.8vw, 2.8rem)',
                  lineHeight: 1.12,
                  letterSpacing: '0.015em',
                  color: R.ink,
                  marginBottom: 18,
                }}
              >
                Five things
                <br />
                Traceo does.
              </h2>
              <p
                data-animate
                style={{
                  ...s(80),
                  color: R.inkSub,
                  fontSize: 14.5,
                  lineHeight: 1.7,
                  marginBottom: 28,
                }}
              >
                Five core functions. Nothing more.
              </p>
              <div data-animate style={s(160)}>
                <Link href="/login" id="features-use-traceo" className="registry-use-traceo" style={{ fontFamily: FB }}>
                  <Stamp size={18} strokeWidth={1.8} aria-hidden />
                  Use Traceo
                  <ArrowUpRight size={17} strokeWidth={1.8} aria-hidden />
                </Link>
              </div>
            </div>

            {/* Right: numbered register */}
            <div
              style={{ borderTop: `1px solid ${R.ink}` }}
            >
              <FeatureRow
                delay={0}
                num="01"
                title="Centralized Facility Database"
                desc="Account details, borrower info, and financing amounts for every JV facility. JV1, JV2, and JV3 in one database."
              />
              <FeatureRow
                delay={80}
                num="02"
                title="Chronology Tracking"
                desc="Log each site visit: date, notes, photos. Every follow-up is permanently recorded in sequence, tied to the facility."
              />
              <FeatureRow
                delay={160}
                num="03"
                title="Official Report Generation"
                desc="Generate a full kronologi report in Word and PDF, directly from logged visits. No copy-pasting, no formatting."
              />
              <FeatureRow
                delay={240}
                num="04"
                title="RBAC Access Control"
                desc="Three roles: Admin, Manager, Follow-up Officer. Each sees and does exactly what's relevant. Nothing more."
              />
              <FeatureRow
                delay={320}
                num="05"
                title="Real-Time Portfolio Overview"
                desc="The dashboard shows which accounts are overdue, which need a visit, and what's been resolved. No digging required."
              />
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          CONTACT — Registry counter
      ═══════════════════════════════════════════════════════════════ */}
      <section
        id="contact"
        className="scroll-mt-20"
        style={{ background: R.paper, borderBottom: `1px solid ${R.rule}` }}
      >
        <div className="mx-auto max-w-6xl px-6 py-10 md:px-10 md:py-14">
          <div className="grid gap-14 lg:grid-cols-2 lg:gap-16">
            {/* Left */}
            <div>
              <h2
                data-animate
                style={{
                  ...s(0),
                  fontFamily: FD,
                  fontWeight: 900,
                  textTransform: 'uppercase',
                  fontSize: 'clamp(2rem, 4vw, 3rem)',
                  lineHeight: 1.12,
                  letterSpacing: '0.015em',
                  color: R.ink,
                  marginBottom: 18,
                }}
              >
                Questions?
                <br />
                <span style={{ color: R.seal }}>Let&rsquo;s talk.</span>
              </h2>
              <p
                data-animate
                style={{ ...s(80), color: R.inkSub, fontSize: 14.5, lineHeight: 1.7, maxWidth: 420 }}
              >
                Drop us a message for account access, technical issues, or anything else.
                We&rsquo;ll get back to you.
              </p>
            </div>

            {/* Right: counter rows */}
            <div data-animate style={s(120)}>
              <ContactRow
                icon={<Mail size={16} strokeWidth={1.8} />}
                title="System Administrator"
                value="admin@traceo.my"
                href="mailto:admin@traceo.my"
              />
              <ContactRow
                icon={<Mail size={16} strokeWidth={1.8} />}
                title="Operations Officer"
                value="support@traceo.my"
                href="mailto:support@traceo.my"
              />
              <ContactRow
                icon={<Send size={16} strokeWidth={1.8} />}
                title="Telegram Helpdesk"
                value="@TraceoSupport"
                href="https://t.me/TraceoSupport"
              />

              {/* Office hours — stamp plate */}
              <div style={{ marginTop: 30, display: 'flex' }}>
                <motion.div
                  aria-hidden
                  initial={{ opacity: 0, scale: 1.5, filter: 'blur(4px)', rotate: -14 }}
                  whileInView={{ opacity: 0.94, scale: 1, filter: 'blur(0px)', rotate: -4 }}
                  viewport={{ once: true, amount: 0.6 }}
                  transition={{ duration: 0.4, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  style={{
                    border: `2.5px solid rgba(179,38,30,0.8)`,
                    padding: '13px 20px',
                    mixBlendMode: 'multiply',
                  }}
                >
                  <div
                    aria-hidden
                    style={{
                      border: `1px solid rgba(179,38,30,0.8)`,
                      padding: '8px 12px',
                    }}
                  >
                    <div
                      style={{
                        fontFamily: FD,
                        fontSize: 13,
                        fontWeight: 900,
                        letterSpacing: '0.18em',
                        color: R.seal,
                        textAlign: 'center',
                      }}
                    >
                      WAKTU PEJABAT
                    </div>
                    <div
                      style={{
                        ...refCode,
                        fontSize: 8.5,
                        color: R.seal,
                        marginTop: 6,
                        textAlign: 'center',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        justifyContent: 'center',
                      }}
                    >
                      <Clock3 size={12} aria-hidden />
                      Mon – Fri · 9 am – 5 pm
                    </div>
                  </div>
                </motion.div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════
          PREMIUM FOOTER — Layered card + glass text
      ═══════════════════════════════════════════════════════════════ */}
      <footer className="w-full" style={{ background: '#F0F1F3' }}>
        <div className="px-4 pt-12 pb-0 flex flex-col items-center gap-0">
          <FooterCard />
          <GlassText />
        </div>
      </footer>
    </div>
  )
}

/* ─────────────────────────────────────────────────────────────────────────────
   Footer Sub-Components
───────────────────────────────────────────────────────────────────────────── */

function FooterLogoIcon() {
  return (
    <div
      className="w-8 h-8 rounded-[8px] flex items-center justify-center flex-shrink-0"
      style={{ background: C.brand }}
    >
      <Stamp size={18} color="white" strokeWidth={1.8} aria-hidden />
    </div>
  )
}

function FooterCard() {
  const socials = [
    { label: 'LinkedIn', svg: <BriefcaseBusiness size={18} strokeWidth={1.8} aria-hidden /> },
    { label: 'X / Twitter', svg: <MessageCircle size={18} strokeWidth={1.8} aria-hidden /> },
    { label: 'Website', svg: <Globe size={18} strokeWidth={1.8} aria-hidden /> },
  ]

  const cols: { header: string; links: { label: string; href: string }[] }[] = [
    {
      header: 'Platform',
      links: [
        { label: 'Facilities', href: '/dashboard/fasiliti' },
        { label: 'Tanah JV', href: '/dashboard/tanah-jv' },
        { label: 'Summary', href: '/dashboard/summary' },
        { label: 'Dashboard', href: '/dashboard' },
      ],
    },
    {
      header: 'Resources',
      links: [
        { label: 'Chronology', href: '/dashboard/fasiliti' },
        { label: 'Reports', href: '/dashboard/summary' },
        { label: 'Audit Log', href: '/dashboard/audit' },
        { label: 'Assistant', href: '/dashboard/assistant' },
      ],
    },
    {
      header: 'Company',
      links: [
        { label: 'About Us', href: '#about' },
        { label: 'Contact', href: '#contact' },
        { label: 'Privacy', href: '#privacy' },
      ],
    },
  ]

  return (
    <div className="w-full max-w-6xl mx-auto">
      <div className="bg-[#E9EBEE] rounded-[48px] border border-slate-200 shadow-sm overflow-hidden">
        {/* Inner white box */}
        <div className="bg-white rounded-[40px] m-2 shadow-sm">
          <div className="p-8 md:p-10 lg:p-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 md:gap-12">
            {/* Brand block — spans 2 cols */}
            <div className="lg:col-span-2 space-y-8">
              <div>
                <div className="flex items-center gap-2.5 mb-4">
                  <FooterLogoIcon />
                  <span
                    className="text-[26px] font-bold tracking-tight text-[#0F172A]"
                    style={{ fontFamily: FU }}
                  >
                    Traceo
                  </span>
                </div>
                <p
                  className="text-[#64748B] leading-relaxed text-[16px] font-normal max-w-[320px]"
                  style={{ fontFamily: DM }}
                >
                  Facility monitoring for JV Company, Land, and Individual Loan. Log visits,
                  track accounts, export reports.
                </p>
              </div>

              {/* Social buttons */}
              <div className="flex items-center gap-3">
                {socials.map(({ svg, label }) => (
                  <button
                    key={label}
                    aria-label={label}
                    className="w-[44px] h-[44px] flex items-center justify-center rounded-xl border border-slate-100 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.05)] hover:bg-slate-50 transition-all active:scale-95 text-slate-700 hover:text-slate-900"
                  >
                    {svg}
                  </button>
                ))}
              </div>
            </div>

            {/* Link columns */}
            {cols.map((col) => (
              <div key={col.header} className="space-y-6">
                <h4 className="text-[14px] font-medium text-[#94A3B8]" style={{ fontFamily: DM }}>
                  {col.header}
                </h4>
                <ul className="space-y-4">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      <Link
                        href={l.href}
                        className="text-[15px] font-medium text-[#1E293B] no-underline transition-colors duration-150"
                        style={{ fontFamily: DM }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.color = C.brand
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.color = '#1E293B'
                        }}
                      >
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Legal bar — outside white box, inside gray outer */}
        <div className="px-6 sm:px-12 md:px-16 lg:px-20 py-5 flex flex-col md:flex-row justify-between items-center gap-6 text-[15px]">
          <p className="text-[#64748B] font-medium" style={{ fontFamily: DM }}>
            © 2026 Traceo. Designed & Developed by{' '}
            <strong className="text-[#0066FF] font-bold">@syaakiirr</strong>. All rights reserved.
          </p>
          <div
            className="flex items-center gap-8 text-[#64748B] font-medium"
            style={{ fontFamily: DM }}
          >
            <a
              href="#privacy"
              className="transition-colors duration-150"
              onMouseEnter={(e) => {
                e.currentTarget.style.color = '#1E293B'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = '#64748B'
              }}
            >
              Privacy Policy
            </a>
            <div className="w-[1px] h-4 bg-slate-300" />
            <a
              href="#terms"
              className="transition-colors duration-150"
              onMouseEnter={(e) => {
                e.currentTarget.style.color = '#1E293B'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = '#64748B'
              }}
            >
              Terms of Use
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}

function GlassText() {
  return (
    <div className="relative w-full flex items-center justify-center select-none overflow-hidden pt-0">
      {/* Glass branded text */}
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 1.8, ease: [0.16, 1, 0.3, 1] }}
        className="relative"
      >
        <h2
          className="font-black tracking-normal leading-none select-none text-white px-4"
          style={{
            fontFamily: FU,
            fontSize: 'min(14vw, 150px)',
            textShadow: '0 4px 12px rgba(33,30,23,0.18)',
          }}
        >
          Traceo
        </h2>
      </motion.div>
    </div>
  )
}
