export default function Home() {
  return (
    <main className="page">
      <p className="kicker">Jaecoo Threads Assistant</p>
      <h1>Telegram bridge siap dipakai setelah deploy.</h1>
      <p className="lead">
        Layanan ini menerima perintah dari @JaecooThreadsReminderBot, meneruskan
        pekerjaan ke Grok Bot, lalu menjadwalkan siklus cek Threads berikutnya
        lima menit setelah callback selesai. Jam operasional 05:00–24:00 WIB.
      </p>

      <div className="meta">
        <span className="pill">Vercel + Upstash Redis + QStash</span>
        <span className="pill">Zona waktu Asia/Jakarta</span>
      </div>

      <div className="grid">
        <section className="card">
          <h2>Endpoint</h2>
          <div className="endpoint">
            <span className="method">POST</span>
            <code>/api/telegram</code>
            <p>Webhook Telegram. Perintah: /check, /pause, /resume, /status.</p>
          </div>
          <div className="endpoint">
            <span className="method">POST</span>
            <code>/api/done</code>
            <p>Dipanggil Grok Bot setelah satu siklus cek Threads selesai.</p>
          </div>
          <div className="endpoint">
            <span className="method">POST</span>
            <code>/api/trigger</code>
            <p>Dipanggil QStash untuk memulai siklus terjadwal berikutnya.</p>
          </div>
          <div className="endpoint">
            <span className="method">GET</span>
            <code>/api/health</code>
            <p>Pemeriksaan sederhana bahwa aplikasi merespons.</p>
          </div>
        </section>

        <section className="card">
          <h2>Langkah berikutnya</h2>
          <ul>
            <li>Isi environment variables di Vercel sesuai `.env.example`.</li>
            <li>Hubungkan Upstash Redis dan QStash free tier.</li>
            <li>
              Daftarkan webhook Telegram dengan `npm run telegram:webhook`.
            </li>
            <li>Kirim `/resume` atau `/check` dari chat yang diizinkan.</li>
          </ul>
        </section>
      </div>
    </main>
  );
}
