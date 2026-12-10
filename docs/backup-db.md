# Backup DB Traceo (pelan Supabase Free)

Pelan Free tiada backup harian yang boleh dimuat turun. Backup dibuat di komputer sendiri
dengan `scripts/backup-db.ps1` (Docker Desktop + Supabase CLI). Tiada fail backup atau
connection string masuk ke repo.

## Apa yang disimpan

| Fail | Kandungan |
|---|---|
| `roles.sql` | Role DB tersuai |
| `schema.sql` | Jadual, fungsi, trigger, polisi RLS (skema `public`) |
| `data.sql` | Semua data, termasuk `auth.users` (sahkan selepas backup pertama) |

**Tidak termasuk:** gambar lampiran (di Cloudinary), tetapan Auth Dashboard, JWT secret,
env Vercel. Simpan salinan `.env` dalam pengurus kata laluan.

Lokasi lalai: `%USERPROFILE%\Backups\Traceo\traceo-<tarikh>.zip`, 30 salinan terbaharu.
Log di `logs\`. Jika backup gagal, fail `LAST_BACKUP_FAILED.txt` muncul dalam folder itu.

## Setup (sekali sahaja)

1. Buka Docker Desktop sekali dan pastikan ia berjalan.
2. Ambil connection string **Session pooler** (port 5432): Supabase Dashboard → **Connect**.
   Jangan guna "Direct connection" (IPv6 sahaja pada pelan Free).
3. Simpan connection string (dienkripsi DPAPI di `%USERPROFILE%\.traceo\backup-db.xml`):

   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\backup-db.ps1 -SetConnection
   ```

4. Uji backup pertama:

   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\backup-db.ps1
   ```

5. Daftar jadual harian (Task Scheduler). Ia berjalan bila anda log masuk ke Windows; jika
   komputer tutup pada waktu itu, ia berjalan sebaik sahaja komputer dihidupkan:

   ```powershell
   $script = (Resolve-Path scripts\backup-db.ps1).Path; $action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$script`""; $trigger = New-ScheduledTaskTrigger -Daily -At 12:30; $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 1); Register-ScheduledTask -TaskName 'Traceo DB Backup' -Action $action -Trigger $trigger -Settings $settings -Description 'Backup harian Supabase Traceo'
   ```

   Jalankan sekarang untuk menguji: `Start-ScheduledTask -TaskName 'Traceo DB Backup'`.
   Buang: `Unregister-ScheduledTask -TaskName 'Traceo DB Backup'`.

Jika repo dipindahkan ke folder lain, daftar semula jadual (laluan skrip berubah).

## Salinan kedua

Satu salinan di satu komputer belum cukup (cakera rosak, laptop hilang). Tambah
`-MirrorPath` ke arahan jadual untuk menyalin zip ke cakera luar:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\backup-db.ps1 -MirrorPath E:\Backups\Traceo
```

Jika cakera luar tiada pada masa itu, backup utama tetap dibuat dan amaran ditulis ke log.
Zip **tidak dienkripsi**: jangan letak di cloud drive awam atau kongsi tanpa enkripsi
(contohnya 7-Zip AES-256 atau BitLocker To Go pada cakera luar).

## Restore

Uji restore sekurang-kurangnya sekali, ke **projek Supabase baharu** (pelan Free benarkan 2
projek) atau Supabase lokal, bukan ke projek produksi.

1. Ekstrak zip ke satu folder, contohnya `C:\restore\traceo`.
2. Ambil connection string Session pooler projek sasaran.
3. Jalankan (Docker Desktop mesti berjalan):

   ```powershell
   docker run --rm -v C:\restore\traceo:/b postgres:17 psql --single-transaction -v ON_ERROR_STOP=1 -f /b/roles.sql -f /b/schema.sql -c "SET session_replication_role = replica" -f /b/data.sql -d "postgresql://postgres.<ref>:<PASSWORD>@aws-0-<region>.pooler.supabase.com:5432/postgres"
   ```

   `session_replication_role = replica` mematikan trigger semasa import supaya baki
   fasiliti dan audit tidak dikira semula.

4. Semak: bilangan baris `fasiliti`, `bayaran`, `susulan`, `users` dan `auth.users` sama
   dengan sumber. Kemudian kemas kini env app (`NEXT_PUBLIC_SUPABASE_URL`, kunci API) ke
   projek baharu jika projek lama hilang.

Rujukan: [Supabase – Database Backups](https://supabase.com/docs/guides/platform/backups),
[Backup and Restore using the CLI](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore).
