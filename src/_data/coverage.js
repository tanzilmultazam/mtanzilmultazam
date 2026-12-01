// Press coverage = press.yml (curated: title, summary, link to the talk) merged with the Google
// Sheet tab "Berita" (where news links and their Perma.cc / Wayback copies are pasted).
// - items: entries of press.yml, with archive links from the Sheet filling in or replacing
//   those in press.yml. These are shown on the Talks page.
// - queue: links in the Sheet that are not yet in press.yml. Shown only on /press-status/.
// If the Sheet cannot be reached, press.yml is used alone.
import fs from "node:fs";
import yaml from "js-yaml";

const read = (f) => yaml.load(fs.readFileSync(new URL(`./${f}`, import.meta.url), "utf8"));
const PERMA = /^https:\/\/perma\.cc\/[A-Z0-9]{4}-[A-Z0-9]{4}\/?$/;
const WAYBACK = /^https?:\/\/web\.archive\.org\/web\/\d{4,14}[a-z_]*\/\S+$/;

// Same article whatever the scheme, "www.", trailing slash or tracking parameters.
const key = (u) => {
  try {
    const x = new URL(String(u).trim());
    for (const p of [...x.searchParams.keys()]) if (/^(utm_|fbclid|gclid)/.test(p)) x.searchParams.delete(p);
    return (x.hostname.replace(/^www\./, "") + x.pathname.replace(/\/+$/, "") + (x.search || "")).toLowerCase();
  } catch { return String(u).trim().toLowerCase(); }
};

async function sheetRows() {
  const endpoint = read("profile.yml")?.testimonial_sheet?.endpoint;
  if (!endpoint) return [];
  try {
    const res = await fetch(`${endpoint}?list=press`, { redirect: "follow", signal: AbortSignal.timeout(15000) });
    const data = await res.json();
    if (!data.ok || !Array.isArray(data.items)) throw new Error("the web app does not serve ?list=press yet");
    console.log(`[press] ${data.items.length} links in the Google Sheet`);
    return data.items;
  } catch (e) {
    console.warn(`[press] Google Sheet not reached (${e.message}); using press.yml only`);
    return [];
  }
}

export default async function () {
  const press = read("press.yml") ?? [];
  const rows = await sheetRows();
  const bad = [];
  const clean = (r) => {
    const perma = PERMA.test(r.perma ?? "") ? r.perma.trim() : "";
    const wayback = WAYBACK.test(r.wayback ?? "") ? r.wayback.trim() : "";
    if (r.perma && !perma) bad.push(`row ${r.row}: Perma.cc link not recognised`);
    if (r.wayback && !wayback) bad.push(`row ${r.row}: Wayback link not recognised`);
    return { ...r, perma, wayback };
  };
  const sheet = new Map(rows.map((r) => [key(r.url), clean(r)]));
  if (bad.length) console.warn("[press] Sheet: " + bad.join("; "));

  const known = new Set();
  const items = press.map((p) => {
    const k = key(p.url); known.add(k);
    const s = sheet.get(k);
    return { ...p, perma: s?.perma || p.perma || "", wayback: s?.wayback || p.wayback || "", inSheet: !!s, sheetRow: s?.row };
  });
  const queue = [...sheet.entries()].filter(([k]) => !known.has(k)).map(([, r]) => r);
  return { items, queue, sheetReached: rows.length > 0, sheetProblems: bad };
}
