# Situs akademik Mochammad Tanzil Multazam

Situs ini dibangun dari file data. Isi situs tidak ditulis di HTML. Untuk menambah publikasi,
talk, atau jabatan, cukup edit satu file di `src/_data/`, simpan (commit), dan GitHub akan
membangun ulang situs dalam 1–2 menit.

## Di mana mengubah apa

| Yang ingin diubah | File |
|---|---|
| Nama, foto, teks pembuka, fokus riset, mata kuliah, ID peneliti | `src/_data/profile.yml` |
| Publikasi | `src/_data/publications.yml` |
| Halaman Buku (ringkasan, lisensi, tautan toko cetak) | `src/_data/books.yml` |
| Talk, keynote, workshop | `src/_data/activities.yml` |
| Kota di peta (koordinat) | `src/_data/places.yml` |
| Kunjungan akademik dan kemitraan (MoU, MoA) tanpa ceramah | `src/_data/visits.yml` (Kegiatan → Kunjungan dan kemitraan) |
| Nama negara (EN/ID) | `src/_data/countries.yml` |
| Jabatan dan pekerjaan | `src/_data/positions.yml` |
| Pendidikan | `src/_data/education.yml` |
| Organisasi, editor, reviewer, editor prosiding, asesor | `src/_data/service.yml` |
| Hibah dan penghargaan | `src/_data/funding.yml` |
| Berita di situs lain (Media → Berita) | `src/_data/press.yml` |
| Video YouTube | `src/_data/videos.yml` |
| Tulisan (blog, opini) | satu file per tulisan di `src/posts/` |
| Angka (dokumen Scopus, sitasi, h-index) | `src/_data/metrics.yml` |
| Foto profil | `src/assets/img/portrait.jpg` |
| Logo institusi di carousel Beranda | `src/assets/logos/<id>.svg` (atau `.png`, `.webp`) |

## Contoh: menambah satu talk

Buka `src/_data/activities.yml` di GitHub, klik ikon pensil, lalu tambahkan di paling atas:

```yaml
- id: act-2026-12-nama-singkat
  type: invited-talk          # keynote | invited-talk | presentation | workshop | lecture
  scope: international        # international | national
  title: Judul talk
  event: Nama acara
  host: Institusi penyelenggara
  place: Kota, Negara
  date: 2026-12               # YYYY-MM
  sources: [chat]
```

Klik **Commit changes**. Tab **Actions** akan menampilkan proses build; centang hijau berarti situs sudah diperbarui.

## Video YouTube

Tambahkan satu entri per video di `src/_data/videos.yml`. Isi `activity:` dengan id kegiatan dari `activities.yml` agar video tampil di kartu kegiatan itu (halaman Kegiatan dan Beranda). Semua video juga tampil di **Media → Video**.

```yaml
- youtube: abcdefghijk        # 11 karakter setelah watch?v= atau youtu.be/
  topics: [cyber, business]   # business | cyber | scholcomm, bidang utama di depan
  activity: act-arsip-1       # opsional
  date: '2021-03'             # tanggal kegiatan
  title: Judul video
```

Video baru dimuat dari YouTube (domain youtube-nocookie.com) setelah tombol putar ditekan, sehingga halaman tetap ringan.

Video dan tulisan dikelompokkan menurut tiga bidang riset di `profile.yml` (`research_focus`):
`business` (hukum bisnis dan korporasi), `cyber` (hukum teknologi dan siber), dan `scholcomm`
(infrastruktur komunikasi ilmiah). Satu video atau tulisan boleh masuk lebih dari satu bidang:
tulis bidang utamanya di depan, misalnya `topics: [cyber, business]` untuk materi tentang perusahaan
berbasis blockchain. Materi itu tampil di kedua kelompok, dengan label "Juga di:" yang menunjuk ke
bidang lainnya. Yang tidak diberi `topics:` masuk kelompok **Interdisipliner**. Publikasi di `publications.yml` dan kegiatan di `activities.yml` memakai
`topics:` yang sama. Halaman **Publikasi**, **Kegiatan**, **Media → Video**, dan **Tulisan** memakai tab per bidang
(di halaman Kegiatan, tiap tab tetap dikelompokkan per tahun). Kartu bidang riset di Beranda
menampilkan jumlah kegiatan, video, dan tulisan per bidang, serta kegiatan terbarunya.
Tautan ke `/talks/#cyber`, `/photos/#videos-cyber`, atau `/talks/#<id-kegiatan>` langsung membuka tab yang tepat.

## Tulisan

Salin `docs/contoh-tulisan.md` ke `src/posts/nama-pendek.md`, isi bagian atasnya, lalu tulis teksnya dalam Markdown. Menu **Tulisan** baru muncul di navigasi setelah ada minimal satu tulisan. Tulisan yang terbit di media lain cukup diisi `external_url` dan `outlet`; daftar tulisan akan menautkannya ke sumber asli.

## Peta dan statistik ceramah

Beranda menampilkan peta (Dunia, Asia, Indonesia) dan statistik negara serta kota tempat Anda berceramah, lengkap dengan bendera. Semuanya dihitung otomatis dari `activities.yml`, `places.yml`, dan `visits.yml`.

- Kegiatan dengan `mode: online` atau `mode: hybrid` tampil di peta sebagai lingkaran kosong, tetapi tidak dihitung sebagai kota atau negara yang dikunjungi.
- Kunjungan akademik tanpa ceramah (`visits.yml`) tampil sebagai belah ketupat dan dihitung terpisah.
- Untuk menambah kota baru, isi `places.yml` (nama, kode negara, lintang, bujur). Kalau negaranya baru, tambahkan juga ke `countries.yml` beserta kode ISO numeriknya (`iso_n3`).

## Testimoni

Beranda memuat bagian **Kata kolega**: carousel testimoni terverifikasi yang bergeser otomatis setiap 6 detik.

**Formulir di dalam situs.** Tombol **Tulis testimoni** membuka jendela formulir tanpa berpindah halaman. Isiannya: nama, email (tidak ditampilkan), jabatan dan institusi, negara, bentuk kerja sama, testimoni, dan persetujuan publikasi.

Ke mana isian dikirim ditentukan `profile.yml`, dengan urutan prioritas:

1. `testimonial_sheet.endpoint` terisi: isian langsung menjadi baris baru di Google Sheet (tanpa Google Form).
2. `testimonial_gform.form_id` terisi: isian masuk ke Google Form.
3. Keduanya kosong: formulir membuka aplikasi email pengunjung dengan isian yang sudah terisi.

**Menghubungkan langsung ke Google Sheet (disarankan)**

Sheet penampung sudah dibuat di Google Drive dengan nama *Testimoni Website — Mochammad Tanzil Multazam*, berisi kolom Waktu, Nama, Email, Jabatan dan institusi, Negara, Konteks kerja sama, Testimoni, Persetujuan, Bahasa halaman, Status.

1. Buka Sheet itu, lalu **Ekstensi → Apps Script**.
2. Hapus isi editor, tempel seluruh isi `tools/testimonial-sheet/Code.gs`, lalu simpan.
3. **Terapkan → Deployment baru**, jenis **Aplikasi web**. *Jalankan sebagai*: Saya. *Yang memiliki akses*: **Siapa saja**. Klik Terapkan dan berikan izin.
4. Salin URL aplikasi web (berakhiran `/exec`) ke `testimonial_sheet.endpoint` di `profile.yml`, atau kirim ke Claude.
5. Uji: buka URL `/exec` di browser; harus tampil `{"ok":true,"note":"ready"}`.

Catatan: bila pilihan *Siapa saja* tidak muncul (hanya "Siapa saja di umsida.ac.id"), admin Google Workspace kampus membatasi aplikasi web. Pakai akun Gmail pribadi untuk Sheet dan skripnya, atau minta admin membuka izin itu. Kode menolak isian bot (kolom jebakan), membatasi 30 isian per jam, dan menetralkan teks yang diawali `=`, `+`, `-`, atau `@` agar tidak dijalankan sebagai rumus. Setiap baris baru berstatus *Menunggu verifikasi*; tidak ada yang tampil di situs sebelum Anda menyalinnya ke `testimonials.yml`.

**Menyetujui testimoni dari Sheet**

1. Ubah kolom **Status** baris yang ingin ditampilkan menjadi `Disetujui` (pilihan lain: `Menunggu verifikasi`, `Ditolak`). Dropdown muncul setelah fungsi `setup()` dijalankan sekali di Apps Script.
2. Situs mengambil semua baris `Disetujui` setiap kali dibangun: otomatis setiap hari pukul 04.17 WIB, setiap ada push ke `main`, atau seketika lewat menu **Situs web → Terbitkan sekarang** di Sheet.
3. Yang diambil hanya nama, jabatan, negara, konteks, testimoni, dan bahasa. Email tidak pernah keluar dari Sheet.
4. Mengubah Status kembali ke `Menunggu verifikasi` atau `Ditolak` menghapus testimoni dari situs pada pembangunan berikutnya.

Teks testimoni tampil persis seperti di Sheet. Kalau perlu dipersingkat, potong kalimat utuh dan tandai dengan "…"; jangan mengubah kata-katanya. Testimoni yang ingin diberi terjemahan atau dirapikan sumbernya tetap bisa dipindahkan ke `testimonials.yml` (lalu ubah Status baris itu agar tidak tampil dua kali).

Menu **Terbitkan sekarang** butuh token GitHub di Script Properties (`GITHUB_TOKEN`): token *fine-grained*, hanya untuk repo ini, izin *Actions: Read and write*. Tanpa token, situs tetap diperbarui otomatis sekali sehari.

**Menghubungkan ke Google Form (alternatif)**

1. Buat Google Form dengan 7 pertanyaan, berurutan: Nama lengkap (jawaban singkat), Email (jawaban singkat), Jabatan dan institusi (jawaban singkat), Negara (jawaban singkat), Bentuk kerja sama atau kegiatan (jawaban singkat), Testimoni (paragraf), Persetujuan publikasi (kotak centang dengan satu pilihan, teksnya persis `Persetujuan publikasi: ya`; tambahkan pilihan kedua `Consent to publish: yes` untuk pengunjung versi Inggris).
2. Di Setelan, matikan "Batasi ke pengguna di organisasi Anda" dan "Kumpulkan alamat email". Jangan wajibkan login.
3. Menu ⋮ → **Dapatkan link pra-isi**. Isi setiap kolom dengan teks apa saja, klik **Dapatkan link**, lalu salin.
4. Kirim link itu ke Claude, atau isi sendiri: angka setelah `/forms/d/e/` adalah `form_id`, dan setiap `entry.123456789` adalah nomor untuk kolom yang sesuai.

Setelah testimoni masuk dan dikonfirmasi, salin ke `src/_data/testimonials.yml` dengan `verified: true` dan catatan `consent`. Kutipan ditulis kata demi kata; potongan ditandai "…".

**Salin email.** Tombol **Email me** dan alamat email di footer menyalin alamat ke clipboard dan menampilkan notifikasi, dengan tautan untuk membuka aplikasi email.

## Di media (pemberitaan pihak ketiga)

Berita di situs selain UMSIDA yang menyebut nama Anda tampil di tab **Berita** pada halaman **Media** (alamatnya tetap `/photos/`). Kegiatan yang diberitakan mendapat lencana "Diberitakan …".

**Tempat menaruh tautan:** tab **Berita** di Google Sheet "Testimoni Website".

| Kolom | Isi |
|---|---|
| A. URL berita | Tautan asli berita |
| B. Perma.cc | Misalnya `https://perma.cc/ABCD-1234` |
| C. Wayback Machine | Misalnya `https://web.archive.org/web/20261201073210/https://…` |
| D. Catatan | Catatan pribadi, tidak pernah dipublikasikan |

Baris yang belum punya arsip Perma maupun Wayback otomatis berwarna oranye.

**Alur kerja:**
1. Tempel URL berita di Sheet. Arsipnya boleh menyusul.
2. Minta Claude untuk "proses berita". Claude membaca berita baru, mengecek apakah nama Anda disebut, lalu menulis entrinya di `src/_data/press.yml`, berisi judul, media, tanggal, ringkasan dua bahasa, kutipan verbatim jika ada, dan tautan ke kegiatan.
3. Tautan Perma atau Wayback yang ditempel di Sheet dibaca otomatis di setiap build. Pilih **Situs web → Terbitkan sekarang** agar langsung tampil.

**Halaman status:** `/press-status/` (tidak ada di menu, tidak diindeks) menunjukkan jumlah berita yang tayang, yang belum punya arsip, dan tautan di Sheet yang belum diproses.

**Aturan:**
- `quote` hanya diisi kata-kata yang tercetak dalam tanda kutip di berita. Rilis dari umsida.ac.id ditolak oleh build.
- `outlet_type` diisi salah satu dari:
  - `organization` untuk portal resmi organisasi;
  - `media` untuk media berita;
  - `institution` untuk situs kampus atau lembaga lain.

**Pemasangan sekali** (setelah PR ini di-merge):
1. Salin isi `tools/testimonial-sheet/Code.gs` yang baru ke Apps Script, lalu simpan.
2. Jalankan fungsi `setupBerita` sekali.
3. Pilih Deploy → Manage deployments → ikon pensil → Version: New version → Deploy.

## Kolaborasi penulisan (halaman Publikasi)

Ringkasan di atas tab Publikasi (jumlah institusi rekan penulis, negara, dan karya dengan rekan penulis luar negeri) dihitung otomatis oleh `src/_data/coauthors.js` dari tiga field di setiap entri `publications.yml`:

```yaml
  coauthor_inst: [tstu, fergana-su]   # kunci di institutions.yml, sesuai afiliasi yang tercetak di karya
  coauthor_source: scopus             # scopus | publisher | book-biodata
  coauthor_unknown: 2                 # opsional: rekan penulis yang afiliasinya tidak tercantum
```

- UMSIDA dan afiliasi lain yang Bapak cantumkan sendiri pada karya itu (misalnya RJI) tidak dimasukkan.
- `[]` berarti semua rekan penulis dari UMSIDA. Karya tunggal tidak diberi field ini.
- Kampus cabang dihitung sebagai universitas induknya.
- Afiliasi diambil dari karya yang terbit, bukan afiliasi rekan penulis saat ini.

## Pencarian situs

Kotak "Cari" di navbar membuka halaman `/search/` (dan `/id/search/`). Indeksnya dibuat oleh [Pagefind](https://pagefind.app) sesudah Eleventy, lewat `scripts/search-index.mjs` (`npm run index`, sudah termasuk dalam `npm run build`):

- Teks setiap halaman diambil dari `<main>`; indeks bahasa Indonesia dan Inggris terpisah.
- Daftar panjang (publikasi, kegiatan, kunjungan, video, berita, penghargaan) diberi `data-pagefind-ignore` di template, lalu diindeks per entri dari berkas YAML, sehingga hasil pencarian langsung membuka entrinya (misalnya `/talks/#act-arsip-t05`).
- Tidak ada layanan luar; indeks ikut tersimpan di `_site/pagefind/`.

## Statistik kunjungan

Situs memakai [GoatCounter](https://tanzilmultazam.goatcounter.com) (tanpa cookie, tidak menyimpan alamat IP). Skripnya ada di akhir `src/_includes/base.njk`. Dasbor: https://tanzilmultazam.goatcounter.com. Pratinjau lokal (localhost) tidak dihitung.

## Dua bahasa

Situs tersedia dalam bahasa Inggris (`/`) dan Indonesia (`/id/`), dengan tombol **ID/EN** di menu. Keduanya dibangun dari data yang sama.

- Teks deskriptif ditulis berpasangan: `title` (Inggris) dan `title_id` (Indonesia), atau `{ en: ..., id: ... }`. Kalau versi Indonesia kosong, versi Inggris yang tampil.
- **Judul karya (publikasi, kegiatan, hibah) selalu ditulis dalam bahasa aslinya** di field `title`. Untuk judul non-Inggris, tambahkan terjemahan di `title_en`; terjemahan ini hanya tampil di versi Inggris, dalam kurung siku.
- Teks antarmuka (menu, label, tombol) ada di `src/_data/i18n.yml`.

## Unduhan metadata publikasi

Halaman Publikasi menyediakan `publications.bib` (BibTeX), `publications.ris` (RIS), `publications.json` (CSL-JSON), dan `publications.csv`. Semuanya dibuat otomatis dari `publications.yml`. Zotero, Mendeley, dan EndNote bisa langsung mengimpor BibTeX, RIS, dan CSL-JSON. CSV untuk Excel atau laporan SINTA/BKD; Zotero tidak bisa mengimpor CSV. Setiap publikasi juga diberi penanda COinS, sehingga ekstensi Zotero di browser dapat menyimpan karya langsung dari halaman.

## Aturan data

- `id` tidak boleh sama dan tidak boleh diubah setelah dibuat.
- Tanggal ditulis `YYYY` atau `YYYY-MM`. `end: null` berarti masih aktif. Jabatan yang sudah selesai wajib diberi tahun selesai.
- Status publikasi ditulis apa adanya: `published`, `in press`, `accepted`, `under review`.
- Setiap angka di `metrics.yml` wajib punya `source` dan `retrieved`.
- Jangan menaruh data pribadi di repo ini (NIK, alamat rumah, nomor SK, nominal hibah yang tidak ingin dipublikasikan). Repo ini publik.

Jika ada kesalahan format, build akan berhenti dan tab **Actions** menunjukkan file dan baris yang bermasalah. Situs lama tetap tayang sampai kesalahan diperbaiki.

## CV PDF

Tombol **Download CV (PDF)** di beranda dan footer mengunduh `cv.pdf` (Inggris) atau `cv-id.pdf` (Indonesia), lengkap dengan foto dari `src/assets/img/portrait.jpg`. File ini dibuat ulang otomatis setiap kali situs dibangun, dari data yang sama dengan website, jadi CV selalu sesuai isi `src/_data/`. Tampilan HTML-nya ada di `/cv/` dan `/id/cv/`; tata letaknya di `src/cv.njk` dan `src/assets/css/cv.css`.

## Menjalankan di komputer sendiri (opsional)

Butuh Node.js 22.

```bash
npm install
npm start          # buka http://localhost:8080
npm run build      # cek data + bangun situs + buat cv.pdf (butuh Google Chrome)
npm run build:site # tanpa PDF
```

## Teknis

- Generator: [Eleventy](https://www.11ty.dev/) 3, template Nunjucks, data YAML.
- Deploy: `.github/workflows/pages.yml` (GitHub Actions ke GitHub Pages).
- Validasi data: `scripts/validate.mjs`.
- Metadata: JSON-LD schema.org (`Person`, `ScholarlyArticle`) di setiap halaman.

## Profil ringkas untuk situs lain (laman Perpustakaan)

Halaman bantu: `/embed/` berisi tombol **Salin kode**, **Unduh HTML**, kode iframe, dan pratinjau.

Setiap build menghasilkan profil ringkas bertab (Ringkasan, Publikasi, Kegiatan ilmiah, Pengalaman, Layanan) dari data yang sama:

- `/embed/profil/` (Indonesia) dan `/embed/profile/` (Inggris): halaman untuk iframe.
- `/embed/profil/snippet.html`: potongan HTML mandiri untuk ditempel ke blok *Custom HTML* WordPress. Tab bekerja tanpa JavaScript; semua gaya diberi awalan `.mtm` agar tidak bentrok dengan tema.

**Cara 1, iframe (disarankan, ikut terbarui otomatis):**

```html
<iframe id="mtm-profile" src="https://tanzilmultazam.github.io/mtanzilmultazam/embed/profil/"
        title="Profil Mochammad Tanzil Multazam" loading="lazy"
        style="width:100%;border:0;min-height:900px"></iframe>
<script src="https://tanzilmultazam.github.io/mtanzilmultazam/assets/js/embed.js" defer></script>
```

Skrip kecil itu menyesuaikan tinggi iframe dengan isinya. Jika WordPress menghapus tag `<script>`, iframe tetap tampil dengan tinggi 900 px dan bilah gulir.

**Cara 2, tempel HTML:** salin isi `snippet.html` ke blok *Custom HTML*. Isinya tidak ikut terbarui; tempel ulang setiap ada perubahan.
## Jejaring institusi

Angka "Jejaring institusi" di Beranda, daftar *Tuan rumah dan mitra* di halaman Kegiatan → Ringkasan, dan *Dipercaya oleh* di halaman Pengabdian Profesi dihitung otomatis dari `src/_data/institutions.yml`.

- Setiap institusi ditulis sekali, dengan `type` (`univ`, `gov`, `assoc`, `intl`, `corp`) dan `country`. Fakultas, LPPM, cabang, dan jurnal digabung ke universitasnya; direktorat dan badan digabung ke kementeriannya.
- Kegiatan, kunjungan, jabatan, peran layanan, mitra bestari, penghargaan, dan hibah ditautkan dengan `inst: [id, id]`. Kegiatan bersama boleh punya beberapa id.
- `own: true` (UMSIDA, Silkroad Research Network) tetap tercatat tetapi tidak dihitung.
- "Dipercaya oleh" = institusi yang muncul di jabatan, peran layanan, mitra bestari, penghargaan, atau hibah. "Telah bekerja sama" = semua institusi yang tertaut ke mana pun.
- Pemeriksaan data menghentikan build bila ada `inst` yang tidak terdaftar.

## Carousel logo institusi (Beranda)

Tepat di bawah profil utama, Beranda menampilkan carousel horizontal berisi institusi yang paling sering
bekerja sama dengan Anda. Daftarnya dihitung otomatis dari tautan `inst:` di `activities.yml`, `visits.yml`,
`positions.yml`, `service.yml`, dan `funding.yml` (sama dengan bagian **Jejaring institusi**): institusi dengan
minimal 2 interaksi, diurutkan dari yang paling sering, maksimal 48. UMSIDA dan Silkroad Research Network
(`own: true`) tidak ditampilkan.

Logo diambil otomatis oleh workflow **Fetch institution logos** (`.github/workflows/logos.yml`) dan
disimpan di `src/assets/logos/auto/`, lengkap dengan asal tiap berkas di `sources.json`. Urutannya:
logo/lambang di Wikidata dan Wikipedia (judul artikel di `wiki:`), lalu ikon besar situs resmi (`domain:`).
Workflow berjalan di cabang selain `main` setiap kali `institutions.yml` berubah, atau manual dari tab
**Actions**. Build situs sendiri tidak mengunduh apa pun.

Mengganti logo yang keliru: unggah file ke `src/assets/logos/` (bukan `auto/`) dengan nama persis sama
dengan id di `institutions.yml`, misalnya `ub.svg` atau `apjhi.png`. File ini selalu menang atas hasil
otomatis. Utamakan SVG; PNG/WebP berlatar transparan, lebar ±400 px. Bisa juga menunjuk berkas Wikimedia
tertentu dengan `logo_file: "Nama berkas.svg"`, lalu hapus berkas lamanya di `auto/`.
Selama logo belum ada, kartu menampilkan nama institusi (`short:` jika diisi).
Angka di bawah logo = kegiatan + kunjungan + proyek bersama + peran dari institusi itu.
Untuk mengeluarkan satu institusi dari carousel, tambahkan `carousel: false` pada entrinya.
`npm run validate` menolak file logo yang namanya bukan id institusi.
