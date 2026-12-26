# Jaecoo Threads Reminder

Telegram bridge dan penjadwal callback 5 menit untuk Grok Bot **Jaecoo Threads Assistant**. Aplikasi Next.js (App Router, TypeScript) ini siap di-deploy ke Vercel.

Alur singkat:

1. Anda kirim perintah ke `@JaecooThreadsReminderBot`.
2. App memanggil webhook Grok Bot untuk mulai satu siklus cek Threads.
3. Setelah selesai, Grok Bot memanggil `POST /api/done`.
4. Jika tidak dijeda, QStash memanggil `POST /api/trigger` 5 menit kemudian, selama masih di jam 05:00–24:00 WIB. Di luar jam itu, jadwal berikutnya adalah 05:00 WIB.

## Prasyarat

- Akun GitHub, Vercel, dan Upstash
- Bot Telegram `@JaecooThreadsReminderBot` dan token dari BotFather
- Grok Bot **Jaecoo Threads Assistant** dengan routine yang punya webhook trigger
- Chat ID Telegram yang diizinkan (default `6001819442`)

## 1. Push ke GitHub

```bash
git init
git add .
git commit -m "Add Jaecoo Threads reminder bridge"
git branch -M main
git remote add origin https://github.com/mahesaJenar01/jaecoo-threads-reminder.git
git push -u origin main
```

Jangan commit file `.env` atau `.env.local`.

## 2. Import ke Vercel

1. Buka [vercel.com/new](https://vercel.com/new).
2. Import repository `mahesaJenar01/jaecoo-threads-reminder`.
3. Framework preset: Next.js. Deploy pertama boleh gagal sampai env vars terisi.
4. Salin URL production, misalnya `https://jaecoo-threads-reminder.vercel.app`.

## 3. Hubungkan Upstash Redis dan QStash free tier

Di [console.upstash.com](https://console.upstash.com):

1. Buat database **Redis** free tier. Salin `UPSTASH_REDIS_REST_URL` dan `UPSTASH_REDIS_REST_TOKEN`.
2. Buka **QStash**. Salin:
   - `QSTASH_TOKEN`
   - `QSTASH_CURRENT_SIGNING_KEY`
   - `QSTASH_NEXT_SIGNING_KEY`

Anda juga bisa memasang integrasi Upstash dari Vercel Marketplace. Jika Redis memakai nama `KV_REST_API_URL` / `KV_REST_API_TOKEN`, biarkan saja: client Redis membaca fallback itu.

## 4. Isi environment variables

Di Vercel: **Project → Settings → Environment Variables**. Isi semua nilai dari [`.env.example`](.env.example).

Yang wajib:

| Variable | Keterangan |
| --- | --- |
| `APP_URL` | URL production Vercel, tanpa slash di akhir |
| `TELEGRAM_BOT_TOKEN` | Token bot Telegram |
| `TELEGRAM_WEBHOOK_SECRET` | Secret webhook, karakter `A-Z a-z 0-9 _ -` |
| `TELEGRAM_ALLOWED_CHAT_ID` | Default `6001819442` |
| `CALLBACK_SECRET` | Secret untuk `POST /api/done` |
| `GROK_WEBHOOK_URL` | URL webhook routine Grok Bot |
| `GROK_WEBHOOK_KEY` | Key webhook Grok Bot |
| `UPSTASH_REDIS_REST_URL` | Redis REST URL |
| `UPSTASH_REDIS_REST_TOKEN` | Redis REST token |
| `QSTASH_TOKEN` | Token QStash |
| `QSTASH_CURRENT_SIGNING_KEY` | Signing key saat ini |
| `QSTASH_NEXT_SIGNING_KEY` | Signing key berikutnya |

`APP_URL` harus sama persis dengan origin yang dipanggil QStash. Setelah env berubah, **Redeploy**.

## 5. Siapkan Grok Bot

1. Di desktop, buka routine **Jaecoo Threads Assistant**.
2. Tambahkan webhook trigger. Salin **POST URL** ke `GROK_WEBHOOK_URL` dan **key** ke `GROK_WEBHOOK_KEY`.
3. Minta bot: setelah satu siklus cek Threads selesai, kirim `POST` ke `{APP_URL}/api/done` dengan header `Authorization: Bearer {CALLBACK_SECRET}`.
4. Body webhook dari app berisi `action` (`check` atau `telegram_message`), `reason`, `text`, `chat_id`, dan `callback_url`.

Contoh callback dari Grok Bot:

```bash
curl -X POST "$APP_URL/api/done" \
  -H "Authorization: Bearer $CALLBACK_SECRET"
```

## 6. Daftarkan webhook Telegram

Salin `.env.example` ke `.env.local`, isi nilainya, lalu:

```bash
npm install
npm run telegram:webhook
```

Skrip itu memanggil `setWebhook` ke `{APP_URL}/api/telegram` dan memasang `TELEGRAM_WEBHOOK_SECRET`. Telegram akan mengirim header `X-Telegram-Bot-Api-Secret-Token` pada setiap update.

## 7. Mulai dari Telegram

Kirim pesan dari chat yang diizinkan:

- `/check` — mulai 1 siklus sekarang
- `/pause` — jeda penjadwalan otomatis
- `/resume` — aktifkan lagi; jika sedang jam kerja, langsung cek
- `/status` — status aktif/dijeda, idle/running, selesai terakhir, jadwal berikutnya (WIB)
- teks biasa — diteruskan ke Grok Bot

Setelah deploy pertama, kirim `/resume` atau `/check` supaya loop mulai.

## Perintah lokal

```bash
npm install
copy .env.example .env.local   # Windows
# cp .env.example .env.local   # macOS/Linux
npm run dev
```

Health check: `GET /api/health`.

Webhook Telegram, QStash, dan Grok membutuhkan URL publik. Untuk uji lokal, pakai tunnel HTTPS dan set `APP_URL` ke URL tunnel itu.

## Endpoint

- `POST /api/telegram` — webhook Telegram, hanya chat yang diizinkan, verifikasi secret token
- `POST /api/done` — callback selesai, `Authorization: Bearer <CALLBACK_SECRET>`
- `POST /api/trigger` — dipanggil QStash, diverifikasi signature
- `GET /api/health` — health check
