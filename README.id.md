<p align="center">
  <img src="assets/icon.png" width="96" alt="ikon notchwin" />
</p>

<h1 align="center">notchwin</h1>

<p align="center">
  Notch ala Dynamic Island untuk Windows, lengkap dengan maskot pixel yang ikut memantau Claude Code.<br />
  <a href="README.md">English</a> ·
  <a href="https://github.com/denisans/notchwin/releases/latest">Unduh</a>
</p>

<p align="center">
  <img src="docs/screenshots/tab-stats.png" width="680" alt="notchwin terbuka di tab Stats" />
</p>

Windows tidak punya notch, jadi notchwin menambahkannya: pil hitam kecil yang melayang di tengah
atas layar. Arahkan kursor ke pil itu dan ia membesar jadi panel bertab. Di luar pil, klik tembus
ke aplikasi di bawahnya, jadi tidak mengganggu kerja.

## Pil tertutup

Saat tertutup, pil tetap ringkas tapi tetap memberi tahu apa yang sedang terjadi.

| | |
| --- | --- |
| <img src="docs/screenshots/pill-idle.png" width="280" /> | **Santai.** Maskot duduk di kanan, berkedip, dan melirik ke arah kursor. |
| <img src="docs/screenshots/pill-working.png" width="280" /> | **Claude Code sedang bekerja.** Maskot mengetik dengan titik "berpikir". |
| <img src="docs/screenshots/pill-needs-you.png" width="280" /> | **Claude butuh kamu.** Maskot mengangkat tangan dan tepi pil berkedip oranye saat ada sesi yang menunggu izin atau jawabanmu. |
| <img src="docs/screenshots/pill-focus.png" width="280" /> | **Pomodoro berjalan.** Cincin hitung mundur (sisa menit) di kiri, dan maskot membaca buku. |

## Tab

### Stats

<img src="docs/screenshots/tab-stats.png" width="680" alt="Tab Stats" />

- **Baterai**: persentase, status mengecas, sisa waktu, kesehatan baterai, dan jumlah siklus
- **CPU / GPU**: beban dengan grafik 60 detik terakhir (beban GPU dibaca dari performance counter Windows)
- **RAM / Disk**: memori terpakai dan sisa ruang drive C:
- **Net**: kecepatan unduh/unggah saat ini, plus tombol **speed test** (server Cloudflare, sekitar 15 detik, hanya berjalan saat diklik)

### Claude

<img src="docs/screenshots/tab-claude.png" width="680" alt="Tab Claude" />

Tiga sesi Claude Code terbaru dengan status **RUNNING**, **NEEDS YOU**, atau **IDLE**, beserta
model, nama proyek, dan sisa context window. Batas 200K / 1M mengikuti pengaturan Claude Code-mu.
Klik kartu untuk langsung membuka sesi itu di app Claude.

### Focus

<img src="docs/screenshots/tab-focus.png" width="680" alt="Tab Focus" />

Timer Pomodoro: fokus 25 menit, istirahat 5 menit, istirahat panjang 15 menit setiap 4 ronde,
dan hitungan ronde hari ini. Setelah ronde fokus selesai, istirahat langsung mulai sendiri.
Timer tetap berjalan walaupun notchwin ditutup.

### Play

<img src="docs/screenshots/tab-game.png" width="680" alt="Game Claude Run" />

**Claude Run**: lompati bug dengan klik, <kbd>Spasi</kbd>, atau <kbd>↑</kbd>. Makin lama makin
cepat, dan nanti muncul bug bertumpuk serta bug terbang. Skor terbaik disimpan.

### Clip

<img src="docs/screenshots/tab-clip.png" width="680" alt="Riwayat clipboard dan to-do" />

10 teks terakhir yang kamu salin (klik untuk menyalin lagi) dan daftar to-do singkat.

## Maskot

<img src="docs/screenshots/mascot-moods.png" width="680" alt="Mood maskot" />

| Situasi | Reaksi maskot |
| --- | --- |
| Claude Code bekerja | mengetik dengan titik "berpikir" |
| Claude selesai | melompat dengan kilau |
| Claude menunggumu | mengangkat tangan dengan tanda "?" |
| Context sesi hampir penuh | perut menggembung, bar merah penuh |
| Ronde fokus Pomodoro | membaca buku |
| CPU sibuk | berkeringat dan memerah |
| Baterai 15% atau kurang | lesu dan pucat |
| Charger dicolok | melompat dengan hati kecil |
| PC bangun dari sleep | melambai |
| Kursor digoyangkan di dekatnya | tertawa geli dan pipinya merona |
| Lama tidak ada aktivitas | tertidur |

Matanya juga mengikuti kursor. Di pagi hari dia memegang kopi, larut malam dia menguap, dan di
bulan Desember dia memakai topi Santa.

**Level.** Maskot mendapat XP saat Claude menyelesaikan tugas (+2), setiap ronde fokus Pomodoro
(+5), dan setiap rekor baru Claude Run (+3). Aksesori terbuka bertahap: dasi kupu-kupu (Lv 3),
kacamata hitam (Lv 5), dan mahkota (Lv 10). Arahkan kursor ke maskot untuk melihat levelnya.

## Instalasi

Unduh dari [Releases](https://github.com/denisans/notchwin/releases/latest):

- `notchwin-Setup-<versi>.exe`: installer
- `notchwin-<versi>-portable.exe`: langsung jalan tanpa install

Build-nya belum ditandatangani, jadi Windows SmartScreen mungkin menampilkan "Windows protected
your PC". Klik **More info → Run anyway**.

**Menu tray** (klik kanan ikon maskot di dekat jam): nyalakan atau matikan tiap tab, maskot, dan
suaranya, atur start bersama Windows, atau keluar.

## Privasi

- **Tab Claude dan maskot** membaca file milik Claude Code sendiri: transcript dan status sesi di
  `%USERPROFILE%\.claude`, serta `%APPDATA%\Claude\claude-code-sessions` untuk sesi dari app
  Claude. Tidak ada yang dikirim ke mana pun.
- **Riwayat clipboard** hanya disimpan di PC itu (`%APPDATA%\notchwin\clipboard.json`). Salinan
  yang ditandai rahasia oleh password manager tidak pernah dicatat. Matikan tab Clip di menu tray
  untuk berhenti mencatat.
- **Speed test** hanya menghubungi `speed.cloudflare.com`, dan hanya saat tombolnya diklik.

## Pengembangan

```bash
npm install
npm start             # jalan di Windows (dan di macOS untuk mengerjakan tampilan)
npm run screenshots   # membuat ulang docs/screenshots dengan data contoh
npm run dist          # installer + exe portable (di Windows)
```

Setiap push membangun app Windows di GitHub Actions; push tag `v*` melampirkan file `.exe` ke
halaman rilis.

## Catatan

Tidak berafiliasi dengan atau didukung oleh Anthropic. "Claude" dan "Claude Code" adalah merek
dagang Anthropic; maskotnya adalah fan art dari maskot Claude Code. Screenshot memakai data
contoh.

Lisensi: [MIT](LICENSE)
