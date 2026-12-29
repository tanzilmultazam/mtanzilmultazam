// Year-by-year output for the home chart and the annual report pages, computed from the YAML data.
// Talks = activities.yml (speaking and facilitating; visits are counted separately).
// Publications = publications.yml by year. Reports are built for the years in REPORT_YEARS.
import fs from "node:fs";
import yaml from "js-yaml";

const read = (f) => yaml.load(fs.readFileSync(new URL(`./${f}`, import.meta.url), "utf8")) ?? [];
const yearOf = (d) => Number(String(d ?? "").slice(0, 4)) || null;
const REPORT_YEARS = [2026];

export default function () {
  const acts = read("activities.yml");
  const pubs = read("publications.yml");
  const videos = read("videos.yml");
  const visits = read("visits.yml");
  const press = read("press.yml");
  const funding = read("funding.yml");
  const ip = read("ip.yml");
  const insts = read("institutions.yml");
  const countryList = read("countries.yml");

  const firstPub = Math.min(...pubs.map((p) => Number(p.year)).filter(Boolean));
  const firstTalk = Math.min(...acts.map((a) => yearOf(a.date)).filter(Boolean));
  const last = Math.max(...acts.map((a) => yearOf(a.date)), ...pubs.map((p) => Number(p.year)));
  const first = Math.min(firstPub, firstTalk);

  const years = [];
  for (let y = first; y <= last; y++) {
    const a = acts.filter((x) => yearOf(x.date) === y);
    years.push({
      year: y,
      talks: a.length,
      intl: a.filter((x) => x.scope === "international").length,
      pubs: pubs.filter((p) => Number(p.year) === y).length,
    });
  }
  const max = Math.max(...years.map((y) => Math.max(y.talks, y.pubs)));
  const totals = { talks: acts.length, pubs: pubs.length, intl: acts.filter((a) => a.scope === "international").length };

  const report = (y) => {
    const a = acts.filter((x) => yearOf(x.date) === y).sort((p, q) => String(p.date).localeCompare(String(q.date)));
    const prev = acts.filter((x) => yearOf(x.date) === y - 1);
    const p = pubs.filter((x) => Number(x.year) === y);
    const countries = [...new Set(a.flatMap((x) => x.countries ?? []))];
    const cities = [...new Set(a.map((x) => x.city).filter(Boolean))];
    const hosts = [...new Set(a.flatMap((x) => x.inst ?? []).filter((k) => insts[k] && !insts[k].own))];
    const months = Array.from({ length: 12 }, (_, m) => a.filter((x) => Number(String(x.date).slice(5, 7)) === m + 1).length);
    const topic = (k) => a.filter((x) => (x.topics ?? []).includes(k)).length;
    const awards = (funding.awards ?? []).filter((w) => yearOf(w.date ?? w.year) === y);
    const coauthorInst = [...new Set(p.flatMap((x) => x.coauthor_inst ?? []))];
    return {
      year: y,
      talks: a.length,
      talksPrev: prev.length,
      byScope: { international: a.filter((x) => x.scope === "international").length, national: a.filter((x) => x.scope === "national").length, local: a.filter((x) => x.scope === "local").length },
      online: a.filter((x) => x.mode === "online").length,
      countries,
      byCountry: countries
        .map((code) => ({ code, iso_n3: countryList[code]?.iso_n3, n: a.filter((x) => (x.countries ?? []).includes(code)).length }))
        .sort((p, q) => q.n - p.n),
      cities: cities.length,
      hosts: hosts.length,
      months,
      monthMax: Math.max(1, ...months),
      topics: { business: topic("business"), cyber: topic("cyber"), scholcomm: topic("scholcomm") },
      pubs: p.length,
      pubsPrev: pubs.filter((x) => Number(x.year) === y - 1).length,
      pubTypes: [...new Set(p.map((x) => x.type))].map((t) => ({ type: t, n: p.filter((x) => x.type === t).length })),
      coauthorInst: coauthorInst.length,
      coauthorCountries: [...new Set(coauthorInst.map((k) => insts[k]?.country).filter((c) => c && c !== "ID"))],
      videos: videos.filter((v) => yearOf(v.date) === y).length,
      visits: visits.filter((v) => yearOf(v.date) === y).length,
      press: press.filter((v) => yearOf(v.date) === y).length,
      ip: ip.filter((r) => yearOf(r.applied) === y).length,
      awards,
      intlTalks: a.filter((x) => x.scope === "international"),
    };
  };

  const pages = REPORT_YEARS.flatMap((year) => ["en", "id"].map((lang) => ({ year, lang })));
  return { pages, years, max, first, firstPub, firstTalk, last, totals, reports: REPORT_YEARS.map(report), reportYears: REPORT_YEARS };
}
