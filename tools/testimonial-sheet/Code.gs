/**
 * Receives testimonials from the website form and appends them to this Google Sheet.
 *
 * Setup (once):
 * 1. Open the Sheet "Testimoni Website", then Extensions > Apps Script.
 * 2. Replace the editor contents with this file and save.
 * 3. Deploy > New deployment > type "Web app".
 *    Execute as: Me. Who has access: Anyone. Deploy and authorise.
 * 4. Copy the Web app URL (ends in /exec) into profile.yml > testimonial_sheet.endpoint.
 * 5. Run the function setup() once (Run button): it adds the Status dropdown.
 *
 * Approving: change Status to "Disetujui". The website reads approved rows when it is rebuilt:
 * automatically once a day, or at once through the "Situs web" menu > "Terbitkan sekarang".
 * Only rows with Status "Disetujui" are ever shared, and never the email column.
 *
 * "Terbitkan sekarang" needs a GitHub token (optional):
 * GitHub > Settings > Developer settings > Fine-grained tokens > Generate new token.
 * Repository access: only tanzilmultazam/mtanzilmultazam. Permissions: Actions = Read and write.
 * Then in Apps Script: Project Settings > Script Properties > add GITHUB_TOKEN = the token.
 *
 * News links (tab "Berita"): run setupBerita() once. Paste every news link that names you in
 * column A, and its Perma.cc and/or Wayback link in columns B and C. Rows with no archive yet
 * are shaded. The website reads this tab at every build (/exec?list=press); the Catatan column
 * stays private. New links appear on the website after they are added to press.yml (ask Claude
 * to "proses berita"); until then they are listed on /press-status/ as waiting.
 *
 * After changing this file, update the deployment: Deploy > Manage deployments > edit (pencil)
 * > Version: New version > Deploy. The /exec URL stays the same.
 */
const SHEET_NAME = ""; // empty = first tab
const MAX = { name: 120, email: 160, role: 200, country: 80, context: 200, quote: 600, consent: 300, lang: 5 };
const HOURLY_LIMIT = 30; // rows per hour, a guard against floods
const STATUS = { pending: "Menunggu verifikasi", approved: "Disetujui", rejected: "Ditolak" };
const REPO = "tanzilmultazam/mtanzilmultazam";
const WORKFLOW = "pages.yml";
const PRESS_SHEET = "Berita";
const PRESS_HEAD = ["URL berita", "Perma.cc", "Wayback Machine", "Catatan (tidak dipublikasikan)"];

function doPost(e) {
  const p = (e && e.parameter) || {};
  if (p.website) return reply_(true); // honeypot filled: pretend success, store nothing

  const v = {};
  for (const k in MAX) v[k] = clean_(p[k], MAX[k]);
  if (!v.name || !v.email || !v.role || !v.context || !v.quote || !v.consent) return reply_(false, "missing");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) return reply_(false, "email");

  const cache = CacheService.getScriptCache();
  const n = Number(cache.get("count") || 0);
  if (n >= HOURLY_LIMIT) return reply_(false, "busy");
  cache.put("count", String(n + 1), 3600);

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    sheet_().appendRow([new Date(), v.name, v.email, v.role, v.country, v.context, v.quote, v.consent, v.lang, STATUS.pending]);
  } finally {
    lock.releaseLock();
  }
  return reply_(true);
}

// /exec shows that the endpoint is alive; /exec?list=approved returns approved testimonials
// (no email addresses) for the website build.
function doGet(e) {
  if (e && e.parameter && e.parameter.list === "press") return pressList_();
  if (!(e && e.parameter && e.parameter.list === "approved")) return reply_(true, "ready");
  const rows = sheet_().getDataRange().getValues();
  const head = rows.shift().map(String);
  const col = (name) => head.indexOf(name);
  const c = {
    time: col("Waktu"), name: col("Nama"), role: col("Jabatan dan institusi"), country: col("Negara"),
    context: col("Konteks kerja sama"), quote: col("Testimoni"), consent: col("Persetujuan"),
    lang: col("Bahasa halaman"), status: col("Status"),
  };
  const out = [];
  rows.forEach((r, i) => {
    if (String(r[c.status]).trim() !== STATUS.approved || !String(r[c.consent]).trim()) return;
    const t = r[c.time] instanceof Date ? r[c.time] : new Date(r[c.time]);
    out.push({
      row: i + 2,
      date: isNaN(t) ? "" : Utilities.formatDate(t, "Asia/Jakarta", "yyyy-MM"),
      name: String(r[c.name]), role: String(r[c.role]), country: String(r[c.country]),
      context: String(r[c.context]), quote: String(r[c.quote]), lang: String(r[c.lang] || ""),
      consent: String(r[c.consent]),
    });
  });
  return ContentService.createTextOutput(JSON.stringify({ ok: true, items: out })).setMimeType(ContentService.MimeType.JSON);
}

// Run once: dropdown for Status, existing empty statuses set to pending.
function setup() {
  const sh = sheet_();
  const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  const col = head.indexOf("Status") + 1;
  const rule = SpreadsheetApp.newDataValidation().requireValueInList([STATUS.pending, STATUS.approved, STATUS.rejected], true).build();
  sh.getRange(2, col, sh.getMaxRows() - 1, 1).setDataValidation(rule);
  sh.setFrozenRows(1);
  setupBerita();
}

// Run once: creates the "Berita" tab for news links and their archive copies.
function setupBerita() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(PRESS_SHEET);
  if (!sh) sh = ss.insertSheet(PRESS_SHEET);
  sh.getRange(1, 1, 1, PRESS_HEAD.length).setValues([PRESS_HEAD]).setFontWeight("bold");
  sh.setFrozenRows(1);
  sh.setColumnWidth(1, 420); sh.setColumnWidth(2, 220); sh.setColumnWidth(3, 320); sh.setColumnWidth(4, 260);
  if (sh.getLastRow() < 2) {
    const seed = [
      ["https://muhammadiyah.or.id/2026/03/menimbang-rasionalitas-investasi-kripto-antara-inovasi-teknologi-dan-risiko-spekulasi/", "https://perma.cc/CA8L-VJ22", ""],
      ["https://megapolitan.id/kripto-bukan-sekadar-mata-uang-menelisik-logika-investasi-dan-risiko-di-balik-blockchain/", "https://perma.cc/6PJG-D4HX", ""],
      ["https://blockchainmedia.id/akademisi-muhammadiyah-soroti-rasionalitas-investasi-kripto/", "https://perma.cc/KPZ8-Y4K5", ""],
      ["https://maklumat.id/pakar-umsida-luruskan-salah-kaprah-kripto-dan-bitcoin-di-masyarakat/", "https://perma.cc/7DB3-YEXS", ""],
      ["https://ibtimes.id/muhammadiyah-mulai-mengkaji-cryptocurrency-dan-blockchain/", "https://perma.cc/8BDS-YK9J", ""],
      ["https://unram.ac.id/en/news/unram-hosts-apjhi-2026-annual-meeting-and-international-seminar-to-strengthen-the-integrity-of-indonesian-law-journals/", "", "https://web.archive.org/web/20261201073210/https://unram.ac.id/en/news/unram-hosts-apjhi-2026-annual-meeting-and-international-seminar-to-strengthen-the-integrity-of-indonesian-law-journals/"],
      ["https://www.unja.ac.id/fh-unja-gelar-forum-group-discussion-bersama-asosiasi-pengelola-jurnal-hukum-se-indonesia/", "https://perma.cc/P66X-WPL7", ""],
      ["https://en.mkri.id/news/details/2023-05-12/Participants_of_Workshop_on_Academic_Publication_Learn_Journal_Management", "https://perma.cc/GVY4-TVPH", ""],
      ["https://pmc.unpatti.ac.id/2020/07/webtalk-2-peningkatan-tata-kelola-jurnal-menuju-akreditasi-sinta/", "https://perma.cc/EA26-SQRS", ""],
      ["https://pai.unida.gontor.ac.id/dosen-pai-unida-gontor-ikuti-lokakarya-literasi-jurnal/", "https://perma.cc/7MM3-47XS", ""],
      ["https://unida.gontor.ac.id/unida-gontor-menuju-akreditasi-jurnal-nasional-dan-internasional/", "", "https://web.archive.org/web/20190207200304/https://unida.gontor.ac.id/unida-gontor-menuju-akreditasi-jurnal-nasional-dan-internasional/"],
      ["https://andri.staff.ut.ac.id/510/", "https://perma.cc/EHD7-UKBJ", ""],
      ["https://andri.staff.ut.ac.id/akomodasi-keinginan-dosen-ut-publis-pada-jurnal-bereputasi-lppm-fasilitas-dengan-batch-2/", "https://perma.cc/9WHB-QJFC", ""],
      ["https://ep.usu.ac.id/index.php/pengumuman/211-e-workshop-peningkatan-kompetensi-penelitian.html", "https://perma.cc/BUH3-FZ89", ""],
      ["https://id.creativecommons.net/2020/02/02/diskusi-untuk-bidang-publikasi-karya-ilmiah-daring-dengan-perwakilan-doaj/", "https://perma.cc/FSC4-7YB3", ""],
      ["https://riaureview.com/news/detail/2897/pendidikan/adv/pekanbaru/rektor-unilak-sambut-hangat-rektor-sampoerna-university-hadir", "https://perma.cc/X4MK-U8TD", ""],
      ["https://andri.staff.ut.ac.id/lppm-ut-genjot-publikasi-ilmiah/", "https://perma.cc/5MWN-QAUT", ""],
      ["https://www.ihdn.ac.id/berita-ihdn/institut-hindu-dharma-negeri-denpasar-tuan-rumah-munas-relawan-jurnal-indonesia-rji-2019/", "https://perma.cc/7UH8-FB5M", ""],
      ["https://www.mkri.id/index.php?page=web.Berita&id=18261&menu=2", "https://perma.cc/P5TL-JTFZ", ""],
    ];
    sh.getRange(2, 1, seed.length, 3).setValues(seed);
  }
  // Shade rows that have a news link but neither archive yet.
  const range = sh.getRange("A2:D1000");
  const rule = SpreadsheetApp.newConditionalFormatRule()
    .whenFormulaSatisfied('=AND($A2<>"",$B2="",$C2="")').setBackground("#FCE8C8").setRanges([range]).build();
  sh.setConditionalFormatRules([rule]);
}

// /exec?list=press: news links with their archive copies. The Catatan column is never shared.
function pressList_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(PRESS_SHEET);
  const out = [];
  if (sh && sh.getLastRow() > 1) {
    sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues().forEach((r, i) => {
      const url = String(r[0]).trim();
      if (/^https?:\/\//.test(url)) out.push({ row: i + 2, url: url, perma: String(r[1]).trim(), wayback: String(r[2]).trim() });
    });
  }
  return ContentService.createTextOutput(JSON.stringify({ ok: true, items: out })).setMimeType(ContentService.MimeType.JSON);
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu("Situs web").addItem("Terbitkan sekarang", "publishNow").addToUi();
}

// Starts the website build on GitHub, so newly approved testimonials appear in a few minutes.
function publishNow() {
  const ui = SpreadsheetApp.getUi();
  const token = PropertiesService.getScriptProperties().getProperty("GITHUB_TOKEN");
  if (!token) { ui.alert("GITHUB_TOKEN belum diisi di Script Properties. Situs tetap diperbarui otomatis sekali sehari."); return; }
  const res = UrlFetchApp.fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${WORKFLOW}/dispatches`, {
    method: "post", contentType: "application/json", muteHttpExceptions: true,
    headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" },
    payload: JSON.stringify({ ref: "main" }),
  });
  const ok = res.getResponseCode() === 204;
  ui.alert(ok ? "Pembaruan situs dimulai. Testimoni yang disetujui tampil dalam 2–3 menit." : "Gagal (" + res.getResponseCode() + "): " + res.getContentText().slice(0, 200));
}

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return SHEET_NAME ? ss.getSheetByName(SHEET_NAME) : ss.getSheets()[0];
}

// Trim, cut to length, and stop spreadsheet formula injection.
function clean_(value, max) {
  let s = String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function reply_(ok, note) {
  return ContentService.createTextOutput(JSON.stringify({ ok: ok, note: note || "" })).setMimeType(ContentService.MimeType.JSON);
}
