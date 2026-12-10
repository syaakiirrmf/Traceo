# Traceo — Kefahaman Sistem & Flow

Rumusan hasil kajian kod (baca sahaja) pada 2026-12-09. Meliputi migration `001`–`037`
dan kod pada commit `dcdfd2f` + perubahan belum di-commit ketika itu.

## Gambaran keseluruhan

Sistem dalaman untuk menjejak **fasiliti pembiayaan JV**, menggantikan Excel/Word.

| Kod | `kategori` | Maksud |
|---|---|---|
| JV1 (`JV-xxx`) | `jv_syarikat` | JV syarikat |
| JV2 (`JVT-xxx`) | `jv_tanah` | JV tanah (kontraktor) |
| JV3 (`PL-xxx`) | `pinjaman_individu` | Pinjaman individu |

Registry tanah (`tanah_jv`) berasingan daripada fasiliti.

**Stack:** Next.js 16 (App Router, Server Actions), Supabase (Postgres + RLS + Auth), Upstash Redis
(rate limit, cache, tab session), Cloudinary (lampiran), Resend/nodemailer (emel), Gemini (AI),
Sentry. Deploy di Vercel, region `sin1`.

## 1. Auth & kawalan akses (4 lapisan)

1. **`proxy.ts`** (setiap request)
   - Sahkan JWT secara lokal (`getClaims()`). Tiada sesi: halaman → `/login`, API → 401.
   - **Idle timeout 2 jam** melalui cookie `traceo_last_active` (sliding window).
   - **Tutup tab = logout**: Redis simpan set tab hidup (heartbeat `/api/auth/tab-ping`, grace 20s),
     disemak paling kerap sekali setiap 30s.
   - Semakan role di edge hanya untuk `/api/superadmin`.
2. **Layout/page**
   - `app/(dashboard)/layout.tsx` sekat akaun `tidak_aktif`.
   - `assertPageAccess` (`lib/auth/access-control.ts`): override `page_access` / `feature_access`
     dahulu, kemudian matriks statik `PAGE_PERMISSIONS`. Halaman tiada dalam peta = DENY.
     Keputusan di-cache dalam Redis 10 minit; dibuang oleh `invalidateUserAccessCache()`.
3. **Server Actions**: setiap action → `getCurrentUser()` → `hasPermission()`
   (`lib/auth/permissions.ts`) → rate limit (`rateLimitAction`).
4. **RLS + RPC Postgres** (sempadan sebenar): `pegawai_susulan` hanya baca fasiliti dalam
   `fasiliti_pegawai`. Mutasi utama melalui RPC `traceo_*` yang semak role dan tulis audit
   dalam transaksi yang sama.

**Role:** `superadmin` > `admin` > `pengurus` > `pegawai_susulan` > `viewer`.
Superadmin melepasi semua semakan (app dan RLS bypass).

## 2. Flow kewangan

### Formula baki (migration 034)

```
jumlah_tunggakan_semasa = max(0, jumlah_pembiayaan + untung − SUM(bayaran.jumlah))
  untung = perkongsian_keuntungan     (jv_tanah)
         = jumlah_dividen_tempoh      (JV1 / JV3)
  status selesai → 0
```

- **Dikira oleh trigger DB** `zz_calculate_facility_balance` (BEFORE INSERT/UPDATE pada `fasiliti`).
  App juga kira melalui `facilityBalance()` (`lib/arrears.ts`) dan hantar nilainya, tetapi trigger
  yang menentukan nilai akhir.
- Insert/update/delete pada `bayaran` → trigger `refresh_payment_balance` kira semula baki
  fasiliti berkenaan; `lock_payment_facility` lock baris fasiliti supaya bayaran serentak tidak berlanggar.
- `jumlah_bayaran` pada `fasiliti` = jumlah semua bayaran (dikekalkan oleh trigger).

### Dividen / perkongsian keuntungan

- JV1/JV3: senarai `penerima_dividen` (JSON): `nama`, `bulanan`, `bulan` (1–120),
  `jumlah_override` pilihan. Trigger `validate_penerima_dividen` sahkan senarai dan jumlahkan
  `dividen_bulanan`, `jumlah_dividen_tempoh`, `tempoh_dividen_bulan` (NULL jika tempoh bercampur).
- JV2: guna `perkongsian_keuntungan` (amaun tetap); penerima tidak dibenarkan.

### Medan yang rekod sahaja

- `caj_lewat`, `tunggakan_dividen`, `bayaran_tambahan`: **tidak** masuk formula baki.
- **Waive MD** (`jumlah_waive_md`, `sebab_waive_md`, `waive_md_oleh`, `waive_md_pada`):
  rekod sahaja, tidak menolak tunggakan. Hanya admin/pengurus/superadmin boleh set.

### Settle

- `cara_selesai`: `bayaran_penuh` (default bila status `selesai`) atau `melalui_aset`
  (butang `settleViaAsset`, wajib `penama_aset`). Status `selesai` → tunggakan 0.

### Bayaran (`lib/actions/bayaran.ts`)

- Jenis: `modal`, `dividen`, `caj_lewat`, `lain`, `na`.
- Kaedah: `internet_banking`, `tunai`, `cek`, `lain` (+ `kaedah_bayaran_lain`).
- Tambah/edit: admin, pengurus, pegawai (pegawai hanya edit rekod sendiri). Padam: admin/pengurus.
- Ditulis terus ke jadual (bukan RPC); audit ditulis berasingan melalui `traceo_audit()` (best-effort).

### Perbelanjaan (migration 026)

Belanja syarikat untuk projek (`jumlah_keluar`, `jumlah_bayar`; baki = keluar − bayar, dikira di app).
Berasingan dan tidak menjejaskan baki fasiliti.

## 3. Flow susulan (follow-up)

```
Pegawai isi borang + foto
 → validate fail (had 10 fail / 10MB / 50MB, signature, HEIC ditolak)
 → upload Cloudinary (3 serentak)
 → RPC traceo_tambah_susulan (susulan + lampiran + audit, atomik)
     ├ gagal → padam fail Cloudinary (compensation)
     ├ admin/pengurus/superadmin → auto 'diluluskan'
     └ pegawai → 'menunggu' + emel kepada admin
 → /dashboard/approvals → lulus / tolak (MUKTAMAD — hanya baris 'menunggu' boleh diputuskan)
```

- Superadmin meluluskan melalui `putuskanSusulan()` (`lib/susulan-kelulusan.ts`) kerana versi lama
  RPC `traceo_lulus_susulan` menolak superadmin (migration 028 membetulkannya).
- **Kronologi** DOCX/PDF mengambil susulan `menunggu` + `diluluskan`; hanya `ditolak` dikecualikan.

## 4. Dashboard, cache & notifikasi

- Pegawai → `OfficerDashboardView` (fasiliti yang ditugaskan sahaja; tidak guna cache metrik).
- Role lain → RPC `dashboard_metrics` (migration 031/034): semua agregat dalam satu panggilan.
  Cache Redis 30s, key `dash:metrics:v2:<role>:<kategori>`. Fallback kira dari baris jika RPC tiada.
- Selepas mutasi: `invalidateDashboardMetricsCache()` + `revalidatePath('/dashboard', 'layout')`.
- Notifikasi loceng (`lib/notifications.ts`): fasiliti `tertunggak` / `tindakan_guaman`,
  kritikal bila > 90 hari tiada susulan. Cache 20s per pengguna.
- `cacheSetInBackground()` (`lib/cache.ts`) tulis cache selepas response melalui `after()`.
- Client router cache (`next.config.ts`): `staleTimes.dynamic = 120s`.
- Semua cache Redis fail-open: Redis tiada/down → query DB seperti biasa.

## 5. AI assistant

`POST /api/chat`:

1. Semak origin, saiz body, auth, `tidak_aktif`, permission `lihat_assistant`.
2. Rate limit 30/min per pengguna (fail-open).
3. Simpan sesi/mesej ke `chat_sesi` / `chat_mesej` (owner-only RLS).
4. Lapisan 1: regex `AI_ROLE_SCOPE` sekat soalan terlarang mengikut role sebelum sampai ke model.
5. Lapisan 2: konteks role disuntik ke system prompt.
6. Model `gemini-3.1-flash-lite`, sehingga 4 pusingan tool (`MAX_TOOL_ROUNDS`):
   `get_fasiliti_summary`, `get_susulan_terkini`, `generate_kronologi_pdf`
   (`lib/ai/tools.ts`, `lib/ai/functions.ts`).
7. Tool guna **client Supabase milik pengguna**, jadi RLS tetap terpakai.

## 6. Cron keep-alive

Commit "add bot to que the queries" ialah **Vercel Cron harian** (`0 1 * * *` UTC) ke
`/api/cron/keep-alive`, dilindungi `CRON_SECRET`. Ia membuat satu query ringan (admin client)
supaya projek Supabase pelan Free tidak di-pause selepas 7 hari tanpa aktiviti. Bukan queue.

## 7. Audit

- Jadual `log_audit` (immutable dari sudut app). Tindakan dan entiti di-whitelist dalam polisi
  `log_audit_insert` dan RPC `traceo_audit()`.
- RPC mutasi menerima `p_butiran` (JSONB); edit menyimpan diff `{dari, ke}` melalui
  `buildPerubahan()` (`lib/audit-describe.ts`).

## 8. Pengurusan pengguna (`lib/actions/users.ts`, `lib/actions/profil.ts`)

- **Cipta:** semak kekuatan kata laluan (≥ 8, huruf besar/kecil + nombor) dan HaveIBeenPwned
  (k-anonymity, fail-open) → `auth.admin.createUser` (service role) → RPC `traceo_cipta_pengguna`
  (admin/superadmin). Gagal RPC → auth user dipadam (compensation).
- **Kemaskini:** sync emel/kata laluan ke Supabase Auth dahulu, kemudian RPC
  `traceo_kemaskini_pengguna`; gagal → emel auth dipulihkan. Akaun legasi (`auth_id` NULL) diberi
  identiti auth baharu dan dipautkan melalui RPC `traceo_paut_auth`.
- **Status:** RPC `traceo_kemaskini_status_pengguna`; `tidak_aktif` disekat di layout, actions dan API.
- **Profil:** tukar kata laluan perlu kata laluan semasa (disahkan dengan `signInWithPassword`).

## 9. Kronologi & eksport

| Output | Laluan | Kandungan |
|---|---|---|
| DOCX fasiliti | `lib/actions/kronologi.ts` → `/api/fasiliti/[id]/kronologi` | Maklumat fasiliti + kewangan + susulan bukan-`ditolak` + **imej lampiran** (di-fetch dari URL, diubah saiz dengan `sharp`) |
| PDF fasiliti | `lib/pdf/kronologiPdfme.ts` (pdfme) | Sama, tanpa imej |
| DOCX/PDF tanah | `lib/actions/tanah_kronologi.ts`, `lib/pdf/tanahKronologiPdfme.ts` | Admin/pengurus/viewer sahaja |
| Excel fasiliti | `/api/export/fasiliti` | Ikut filter UI; helaian kedua lot tanah (admin/pengurus); cap 2000 |
| PDF ringkasan | `/api/export/ringkasan` | Portfolio; pegawai diskop kepada tugasan |

Semua eksport: `requireApiUser(permission)` → rate limit (fail-open) → audit `traceo_audit()`.

## 10. Tanah JV

- Registry lot (`tanah_jv`): tambah/edit oleh admin/pengurus (`tambah_fasiliti`/`edit_fasiliti`),
  padam admin sahaja. Halaman senarai lama `/dashboard/tanah-jv` kini redirect ke
  `/dashboard/fasiliti?kategori=tanah_lot`.
- Susulan tanah guna jadual `susulan` yang sama (`tanah_id` diisi, `fasiliti_id` NULL; constraint 007
  memastikan tepat satu). RLS: hanya admin/pengurus/viewer boleh baca susulan tanah.
- Semua lot dikira "Land Assets" dalam `/dashboard/aset` dan `totalCagaran` dashboard.

## 11. Superadmin & override akses

- `/dashboard/superadmin` (peranan `superadmin` sahaja) mengurus `page_access` dan `feature_access`
  melalui `/api/superadmin/*`. RLS: hanya superadmin boleh tulis; pengguna baca baris sendiri.
- **Page override** dikuatkuasakan hanya di halaman yang memanggil `assertPageAccess` /
  `PageAccessGuard` (senarai fasiliti, aset, summary, approvals, susulan, audit, users, assistant,
  halaman tanah). Tidak dikuatkuasakan di: `/dashboard`, `/dashboard/profil`, detail/edit/kronologi
  fasiliti, summary JV1/JV2/JV3.
- **Feature override tidak dikuatkuasakan di mana-mana** (lihat isu 11 di bawah).

## 12. Infrastruktur sokongan

- **Emel** (`lib/email.ts`): Gmail SMTP (nodemailer) jika dikonfigurasi, jika tidak Resend.
  Kegagalan Gmail tidak jatuh balik ke Resend. `NOTIFY_OVERRIDE` menghantar semua emel ke satu
  alamat; ada penapis salinan seiras dalam memori. Nilai HTML di-escape (`esc()`).
- **Lampiran** (`lib/storage/*`): maks 10 fail / 10MB setiap satu / 50MB jumlah; HEIC ditolak;
  semakan magic-byte; nama fail dibersihkan; upload Cloudinary 3 serentak.
- **Rate limit** (`lib/ratelimit.ts`): login fail-closed (5/60s per IP); lain-lain fail-open + Sentry.
- **Kod rujukan** (`next_kod_rujukan`, 009/010): `JV-`, `JVT-` (sequence dikongsi) dan `PL-`.
  Data import bermula `001`; rekod baharu menyambung dari sequence (sekitar 2038/3026).
- **Seed:** `seed.sql` mendokumenkan akaun `admin@traceo.dev` dengan kata laluan contoh; pastikan
  kata laluan itu tidak digunakan di DB sebenar.

## Isu yang ditemui & status pembetulan

| # | Isu | Pembetulan |
|---|---|---|
| 1 | `harga_jualan` kolum `TEXT` dan borang mencadangkan "400,000 - BUNGALOW", tetapi RPC `traceo_tambah_fasiliti` / `traceo_edit_fasiliti` melakukan cast `::numeric` (gagal simpan, termasuk settle-via-asset JVT). | Migration `038`: pastikan kolum TEXT + takrif semula kedua-dua RPC tanpa cast. |
| 2 | Migration `037` ada typo sintaks `IS NULL+-`. | Typo dibetulkan dalam `037`; `038` menetapkan semula kolum + constraint kaedah bayaran secara idempoten. |
| 3 | Jadual `bayaran` tiada dalam migration; polisi RLS tidak didokumenkan; app tidak semak tugasan pegawai semasa tambah bayaran. | `026b_bayaran.sql` (jadual, IF NOT EXISTS). `038` buang semua polisi `bayaran` sedia ada dan cipta set muktamad (pegawai mesti ditugaskan). `lib/actions/bayaran.ts` semak tugasan pegawai untuk tambah & edit. |
| 4 | `notifyOverdue` hantar emel setiap kali fasiliti `tertunggak` di-edit. | Emel hanya bila status bertukar ke `tertunggak` (`lib/actions/fasiliti.ts`). |
| 5 | Carian teks dimasukkan terus ke `.or()` PostgREST (AI tool, senarai fasiliti, aset, eksport): koma/kurungan menyebabkan ralat 400 dan boleh menyuntik syarat. | Helper `lib/search.ts` (`ilikeOrFilter`) dengan nilai berpetik; digunakan di semua 6 tempat; ujian `lib/search.test.ts`. |
| 6 | Dokumentasi lapuk (setakat migration 021). | `README.md` dan `docs/api-reference.md` dikemas kini. |

**Perlu tindakan manual:** jalankan `supabase/migrations/038_fix_bayaran_rls_harga_jualan.sql`
(dan `026b_bayaran.sql`, selamat kerana IF NOT EXISTS) di Supabase Dashboard → SQL Editor.
Pembetulan 1–3 di peringkat DB tidak berkuat kuasa sehingga ini dibuat.

**Lint:** `eslint-config-next` dinaik taraf dari 15.5.29 ke 16.4.5 (sepadan dengan `next`), jadi
`eslint.config.mjs` (flat config) berfungsi semula dan `npm run lint` lulus.

**Masih terbuka:** migration `008` dan `017` tiada dalam repo (kandungan asal tidak diketahui).

### Temuan kajian lanjutan (sudah dibetulkan)

| # | Keterukan | Isu | Pembetulan |
|---|---|---|---|
| 7 | Tinggi | Admin boleh menaikkan sesiapa (termasuk diri sendiri) ke `superadmin` | Migration 039: RPC pengguna dan polisi `users_*_admin` menyekat admin daripada memberi atau mengubah peranan superadmin; `kemaskiniPeranan` mengesahkan peranan dengan `perananSchema` |
| 8 | Tinggi | Akaun `tidak_aktif` masih boleh membaca data melalui API Supabase | Migration 039: `get_current_user_id/role()` pulangkan NULL jika bukan `aktif` (semua RLS tertutup); `toggleUserStatus` kini ban identiti auth (`ban_duration`) dan tarik balik bila diaktifkan semula |
| 9 | Sederhana | URL lampiran tidak disahkan (blind SSRF, phishing) | CHECK `lampiran_url_cloudinary_check` (NOT VALID, rekod baharu); DOCX hanya fetch URL `https://res.cloudinary.com/`; pautan UI guna `safeLampiranHref` |
| 10 | Sederhana | GRANT salah signature dalam 027 | Dibetulkan kepada `(jsonb, uuid[], jsonb)` |
| 11 | Sederhana | Feature override superadmin tiada kesan | `lib/auth/authorize.ts` → `isAllowed()` menggantikan `hasPermission()` dalam semua server actions dan API route |
| 12 | Tinggi | `traceo_paut_auth` live ialah SECURITY DEFINER tanpa sekatan superadmin (admin boleh ambil alih akaun superadmin) | Migration 040 menggantikannya dengan versi INVOKER: akaun legasi sahaja, superadmin oleh superadmin |
| 17 | Tinggi | Jadual `*_backup_20260913` tanpa RLS, anon ada semua keistimewaan | Migration 040: ENABLE RLS + REVOKE anon/authenticated |
| 13 | Rendah | Tooltip Waive MD salah | Kini "recorded only, not deducted" |
| 14 | Rendah | Page override tidak meliputi semua halaman | `assertPageAccess` ditambah pada summary JV1–3, detail/edit/kronologi fasiliti dan tambah/edit susulan. `/dashboard` dan `/dashboard/profil` sengaja tidak disekat (destinasi redirect) |
| 15 | Rendah | Audit `cipta_pengguna` simpan `auth_id` | Kini `users.id` (`auth_id` dalam butiran) |
| 16 | Rendah | Gmail gagal tidak jatuh balik ke Resend | Kini cuba Resend jika dikonfigurasi |

**Tindakan manual:** `038` dan `039` sudah disahkan pada DB live (2026-12-09). Jalankan `040`
dalam Supabase SQL Editor.

### Had kajian ini

- Keadaan sebenar DB live (polisi, fungsi, jenis kolum) tidak dapat dibaca; semua di atas berdasarkan
  repo.
- Komponen UI hanya diimbas untuk logik dan akses data, bukan setiap gaya/susun atur.
- Aplikasi tidak dijalankan dalam pelayar untuk setiap peranan.
