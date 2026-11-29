# Situs akademik Mochammad Tanzil Multazam

Situs ini dibangun dari file data. Isi situs tidak ditulis di HTML. Untuk menambah publikasi,
talk, atau jabatan, cukup edit satu file di `src/_data/`, simpan (commit), dan GitHub akan
membangun ulang situs dalam 1–2 menit.

## Di mana mengubah apa

| Yang ingin diubah | File |
|---|---|
| Nama, foto, teks pembuka, fokus riset, mata kuliah, ID peneliti | `src/_data/profile.yml` |
| Publikasi | `src/_data/publications.yml` |
| Talk, keynote, workshop | `src/_data/activities.yml` |
| Kota di peta (koordinat) | `src/_data/places.yml` |
| Kunjungan akademik tanpa ceramah | `src/_data/visits.yml` |
| Nama negara (EN/ID) | `src/_data/countries.yml` |
| Jabatan dan pekerjaan | `src/_data/positions.yml` |
| Pendidikan | `src/_data/education.yml` |
| Organisasi, editor, reviewer, editor prosiding, asesor | `src/_data/service.yml` |
| Hibah dan penghargaan | `src/_data/funding.yml` |
| Angka (dokumen Scopus, sitasi, h-index) | `src/_data/metrics.yml` |
| Foto profil | `src/assets/img/portrait.jpg` |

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

## Peta dan statistik ceramah

Beranda menampilkan peta (Dunia, Asia, Indonesia) dan statistik negara serta kota tempat Anda berceramah, lengkap dengan bendera. Semuanya dihitung otomatis dari `activities.yml`, `places.yml`, dan `visits.yml`.

- Kegiatan dengan `mode: online` atau `mode: hybrid` tampil di peta sebagai lingkaran kosong, tetapi tidak dihitung sebagai kota atau negara yang dikunjungi.
- Kunjungan akademik tanpa ceramah (`visits.yml`) tampil sebagai belah ketupat dan dihitung terpisah.
- Untuk menambah kota baru, isi `places.yml` (nama, kode negara, lintang, bujur). Kalau negaranya baru, tambahkan juga ke `countries.yml` beserta kode ISO numeriknya (`iso_n3`).

## Testimoni

Beranda memuat bagian **Kata kolega**. Isinya carousel yang bergeser otomatis setiap 6 detik, berhenti saat disentuh atau dipilih, dan bisa dijeda.

Alurnya:
1. Pengunjung menekan **Tulis testimoni**. Tombol ini membuka formulir yang alamatnya diisi di `testimonial_form` pada `profile.yml`, misalnya Google Form. Kalau kosong, tombol membuka email berisi templat isian.
2. Anda memeriksa isian dan memastikan penulis setuju testimoninya ditampilkan.
3. Salin isian ke `src/_data/testimonials.yml` dengan `verified: true` dan isi `consent` dengan catatan persetujuannya.

Hanya testimoni `verified: true` yang tampil. Kalau belum ada, bagian ini hanya berisi ajakan menulis testimoni. Testimoni ditulis dalam bahasa aslinya; terjemahan Inggris bisa ditambahkan di `quote_en`.

**Isi Google Form yang disarankan:** nama, jabatan dan institusi, negara, bentuk kerja sama atau kegiatan yang diikuti, testimoni (maksimal 60 kata), dan kotak centang persetujuan publikasi.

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
