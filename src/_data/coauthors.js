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
  return {
    institutions: list.length,
    countries,
    abroad: countries.filter((c) => c !== "ID").length,
    intlPubs: intlPubs.size,
    coauthoredPubs: withCoauthors.length,
    unknown,
    groups,
  };
}
