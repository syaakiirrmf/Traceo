# Traceo — Unified System Design ("Dokumen Registry" World)

> The entire Traceo platform shares a single authoritative pedigree: the **"Dokumen Registry"** (cadastral geran / official archival record).
> Following user feedback on 2026-10-27, the internal application (**selepas login**) adopts a **clean, professional white canvas** (`#FFFFFF`) with crisp neutral borders (`#E5E7EB`) while preserving the prestigious Cinzel / Archivo typography, sharp 2px folio geometry, and authoritative Seal Red (`#B3261E`) interactive branding.

---

## 1. Color System (Registry Tokens — Post-Login App Layer)

- **Canvas Ground**: `#FFFFFF` — clean professional white background for all internal pages.
- **Folio Surface**: `#FFFFFF` — pure white for cards, panels, modals, and tables.
- **Folio Surface Raised**: `#F8F9FA` — subtle neutral contrast for table headers, sub-ledgers, and input cores.
- **Primary Ink**: `#18181B` — crisp, authoritative dark for major titles, primary buttons, and headings.
- **Secondary Ink**: `#52525B` — descriptive copy, folio subtexts, and secondary labels.
- **Tertiary Ink / Muted**: `#71717A` — ledger column headers, timestamps, and subtle hints.
- **Seal Red (Brand Accent)**: `#B3261E` — authoritative wax seal red; reserved for active navigation states, stamps, arrears totals, legal emphasis, and warning badges.
- **Seal Red Subtle**: `rgba(179, 38, 30, 0.06)` / `border: rgba(179, 38, 30, 0.18)` — soft highlights and status badges.
- **Dividers & Rules**: `#E5E7EB` clean neutral hairline borders.
- **Semantic Green (Aktif)**: `#16A34A` — professional green for active/settled status.
- **Semantic Amber (Tunggakan)**: `#D97706` — warm amber for pending/remedial actions.

---

## 2. Typography

- **Display**: Cinzel (`font-cinzel`, `--font-cinzel`)
  - Used in ALL-CAPS or Small-Caps for page mastheads, card headings, section titles, and logo branding.
  - Tracking: `tracking-[0.14em]` on branding, `tracking-wide` on titles.
- **Body & Figures**: Archivo (`font-archivo`, `--font-archivo`)
  - Grotesk with high legibility on high-density financial data.
  - **Tabular nums**: Must use `tabular-nums` on all currency values, counts, codes, and ledger rows.
  - Reference codes: 10–11px, uppercase, `letter-spacing: 0.08em`.

---

## 3. Geometry & Layout (Sharp Folio Corners)

- **Border Radius**: Sharp 2px corners (`rounded-[2px]`) throughout all folio cards, buttons, badges, tables, and modal dialogs.
- **Borders**: 1px to 1.5px clean neutral hairline rules (`#E5E7EB`).
- **Layout Depth**: Crisp, professional planes with minimal noise or diffuse shadows.

---

## 4. Components

### Status Badges & Stamps
- Sharp 2px corners, uppercase `text-[10px]` or `text-xs`, tracking `0.1em`.
- "DIREKOD" / "Aktif": Green or dark ink.
- "Tunggakan" / "Guaman": Seal red `#B3261E` badge or stamp ring.

### Tables & Ledgers
- Header: `bg-[#F8F9FA]`, `text-[10px]` uppercase tracking-wider in neutral tertiary `#71717A`.
- Dividers: `border-[#E5E7EB]` hairline borders.
- Rows: `hover:bg-[#F8F9FA] transition-colors`.
- Currency & IDs: strictly `tabular-nums font-medium`.

### Primary Actions & Buttons
- **Primary**: Solid dark `#18181B`, white text, sharp 2px corners (`rounded-[2px]`), hover warms to seal red `#B3261E`.
- **Secondary**: Pure white surface, `#E5E7EB` border, dark text.
- **Destructive**: Seal red `#B3261E` solid or subtle border.

### Sidebar & TopBar
- **Sidebar**: Pure white `#FFFFFF` ground, `#E5E7EB` dividers, seal red active indicator strip (`border-l-2 border-[#B3261E]`), Cinzel logo stamp.
- **TopBar**: Pure white `#FFFFFF` ground, Cinzel welcome greetings, solid dark role badge, seal red notification bell dot.
