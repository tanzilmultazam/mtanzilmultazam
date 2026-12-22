// Co-authors' institutions and countries, computed from coauthor_inst in publications.yml.
// UMSIDA and my own other affiliations are left out at the data level; see the comment in publications.yml.
import fs from "node:fs";
import yaml from "js-yaml";

const read = (f) => yaml.load(fs.readFileSync(new URL(`./${f}`, import.meta.url), "utf8"));

export default function () {
  const pubs = read("publications.yml");
  const insts = read("institutions.yml");
  const byInst = new Map();
  const withCoauthors = pubs.filter((p) => p.coauthor_inst !== undefined);
  let unknown = 0;
  const intlPubs = new Set();
  for (const p of withCoauthors) {
    unknown += p.coauthor_unknown ?? 0;
    for (const id of p.coauthor_inst) {
      const i = insts[id];
      if (!byInst.has(id)) byInst.set(id, { id, name: i.name, name_en: i.name_en, country: i.country, pubs: [] });
      byInst.get(id).pubs.push({ id: p.id, year: p.year, main: (p.topics ?? ["interdisciplinary"])[0] });
      if (i.country !== "ID") intlPubs.add(p.id);
    }
  }
  const list = [...byInst.values()].map((r) => ({ ...r, pubs: r.pubs.sort((a, b) => a.year - b.year) }));
  const countries = [...new Set(list.map((r) => r.country))].sort((a, b) => (a === "ID" ? -1 : b === "ID" ? 1 : a.localeCompare(b)));
  const groups = countries.map((c) => ({
    country: c,
    items: list.filter((r) => r.country === c).sort((a, b) => b.pubs.length - a.pubs.length || a.name.localeCompare(b.name)),
  }));
  // Institutions ranked by number of joint works (ties share a rank); every institution ranked 1–3 is shown.
  const ranked = [...list].sort((a, b) => b.pubs.length - a.pubs.length || a.name.localeCompare(b.name));
  let rank = 0;
  ranked.forEach((r, i) => { if (i === 0 || r.pubs.length < ranked[i - 1].pubs.length) rank = i + 1; r.rank = rank; });
  const top = ranked.filter((r) => r.rank <= 3 && r.pubs.length > 1);
  // One row per country: institutions and distinct joint works, for the map and its table.
  const ctry = read("countries.yml");
  const byCountry = countries.map((c) => {
    const items = list.filter((r) => r.country === c);
    const works = new Set(items.flatMap((r) => r.pubs.map((w) => w.id)));
    return { code: c, iso_n3: ctry[c]?.iso_n3, home: c === "ID", institutions: items.length, works: works.size };
  }).sort((a, b) => (a.home ? -1 : b.home ? 1 : b.works - a.works || b.institutions - a.institutions));
  // For the home page card, in the same shape as reach.js: total, byType, countries.
  const TYPES = ["univ", "gov", "assoc", "intl", "corp"];
  const card = {
    total: list.length,
    byType: TYPES.map((t) => ({ type: t, n: list.filter((r) => insts[r.id].type === t).length })).filter((x) => x.n),
    countries,
  };
  return {
    card,
    top,
    byCountry,
    institutions: list.length,
    countries,
    abroad: countries.filter((c) => c !== "ID").length,
    intlPubs: intlPubs.size,
    coauthoredPubs: withCoauthors.length,
    unknown,
    groups,
  };
}
