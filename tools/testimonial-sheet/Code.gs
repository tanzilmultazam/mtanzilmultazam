/**
 * Receives testimonials from the website form and appends them to this Google Sheet.
 *
 * Setup (once):
 * 1. Open the Sheet "Testimoni Website", then Extensions > Apps Script.
 * 2. Replace the editor contents with this file and save.
 * 3. Deploy > New deployment > type "Web app".
 *    Execute as: Me. Who has access: Anyone. Deploy and authorise.
 * 4. Copy the Web app URL (ends in /exec) into profile.yml > testimonial_sheet.endpoint.
 *
 * Nothing here publishes a testimonial. New rows arrive with Status "Menunggu verifikasi";
 * a testimonial appears on the website only after it is copied into testimonials.yml.
 */
const SHEET_NAME = ""; // empty = first tab
const MAX = { name: 120, email: 160, role: 200, country: 80, context: 200, quote: 600, consent: 300, lang: 5 };
const HOURLY_LIMIT = 30; // rows per hour, a guard against floods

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
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = SHEET_NAME ? ss.getSheetByName(SHEET_NAME) : ss.getSheets()[0];
    sheet.appendRow([new Date(), v.name, v.email, v.role, v.country, v.context, v.quote, v.consent, v.lang, "Menunggu verifikasi"]);
  } finally {
    lock.releaseLock();
  }
  return reply_(true);
}

// Opening the /exec URL in a browser shows that the endpoint is alive.
function doGet() {
  return reply_(true, "ready");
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
