// Testimonials approved in the Google Sheet (Status "Disetujui"), fetched at build time from the
// Apps Script web app set in profile.yml > testimonial_sheet.endpoint. If the sheet cannot be
// reached, the build continues with the testimonials in testimonials.yml only.
import fs from "node:fs";
import yaml from "js-yaml";

const read = (f) => yaml.load(fs.readFileSync(new URL(`./${f}`, import.meta.url), "utf8"));

export default async function () {
  const endpoint = read("profile.yml")?.testimonial_sheet?.endpoint;
  if (!endpoint) return [];
  const countries = read("countries.yml");
  const code = (name) => {
    const n = String(name || "").trim().toLowerCase();
    if (!n) return null;
    if (countries[n.toUpperCase()]) return n.toUpperCase();
    return Object.keys(countries).find((k) => [countries[k].en, countries[k].id].some((x) => String(x).toLowerCase() === n)) ?? null;
  };
  try {
    const res = await fetch(`${endpoint}?list=approved`, { redirect: "follow", signal: AbortSignal.timeout(15000) });
    const data = await res.json();
    if (!data.ok || !Array.isArray(data.items)) throw new Error("unexpected reply");
    const items = data.items
      .filter((t) => t.name && t.quote && t.consent)
      .map((t) => ({
        id: `testi-sheet-${t.row}`,
        name: t.name,
        role: t.role,
        country: code(t.country),
        source: t.context,
        date: t.date,
        lang: t.lang === "id" ? "id" : "en",
        quote: t.quote,
        consent: `Website form, consent box ticked: "${t.consent}"`,
        verified: true,
      }));
    console.log(`[testimonials] ${items.length} approved in the Google Sheet`);
    return items;
  } catch (e) {
    console.warn(`[testimonials] Google Sheet not reached (${e.message}); using testimonials.yml only`);
    return [];
  }
}
