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

## Aturan data

- `id` tidak boleh sama dan tidak boleh diubah setelah dibuat.
- Tanggal ditulis `YYYY` atau `YYYY-MM`. `end: null` berarti masih aktif. Jabatan yang sudah selesai wajib diberi tahun selesai.
- Status publikasi ditulis apa adanya: `published`, `in press`, `accepted`, `under review`.
- Setiap angka di `metrics.yml` wajib punya `source` dan `retrieved`.
- Jangan menaruh data pribadi di repo ini (NIK, alamat rumah, nomor SK, nominal hibah yang tidak ingin dipublikasikan). Repo ini publik.

Jika ada kesalahan format, build akan berhenti dan tab **Actions** menunjukkan file dan baris yang bermasalah. Situs lama tetap tayang sampai kesalahan diperbaiki.

## CV PDF

Tombol **Download CV (PDF)** di beranda dan footer mengunduh `cv.pdf`. File ini dibuat ulang otomatis setiap kali situs dibangun, dari data yang sama dengan website, jadi CV selalu sesuai isi `src/_data/`. Tampilan HTML-nya ada di `/cv/`; tata letaknya di `src/cv.njk` dan `src/assets/css/cv.css`.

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
