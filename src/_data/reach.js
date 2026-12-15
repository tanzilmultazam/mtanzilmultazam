// Institutional reach, computed from the inst: links in the data files.
// interacted: every institution that hosted, co-hosted or partnered in a talk or visit, or gave a role.
// trusted: institutions that gave a formal role, an honour, a grant, or a reviewer seat.
// The author's own institutions (own: true) are listed but never counted.
import fs from "node:fs";
import yaml from "js-yaml";

const read = (f) => yaml.load(fs.readFileSync(new URL(`./${f}`, import.meta.url), "utf8"));
const TYPES = ["univ", "gov", "assoc", "intl", "corp"];
const CAROUSEL_MIN = 2;
const CAROUSEL_MAX = 48;

export default function () {
  const insts = read("institutions.yml");
  const service = read("service.yml");
  const funding = read("funding.yml");
  const rows = Object.fromEntries(Object.entries(insts).map(([id, i]) => [id, { id, ...i, activities: 0, visits: 0, projects: 0, roles: [] }]));
  const ids = (rec) => [].concat(rec.inst ?? []);

  for (const a of read("activities.yml")) for (const id of ids(a)) rows[id].activities++;
  for (const v of read("visits.yml")) for (const id of ids(v)) rows[id].visits++;
  const role = (r, kind) => ({
    kind,
    role: r.role ?? r.title ?? r.name,
    role_id: r.role_id ?? r.title_id ?? r.name_id,
    start: r.start ?? r.since ?? r.date ?? r.year ?? null,
    end: kind === "reviewer" ? null : r.end ?? (r.start ? null : r.year ?? null),
    current: kind === "reviewer" || ((r.end === null || r.end === undefined) && r.start !== undefined),
  });
  for (const r of read("positions.yml")) for (const id of ids(r)) rows[id].roles.push(role(r, "position"));
  for (const g of ["governance", "community", "editorial", "advisory"]) for (const r of service[g] ?? []) for (const id of ids(r)) {
    const x = role(r, g);
    // Editorial roles name the journal, which the institution name alone does not say.
    if (g === "editorial" && r.org) {
      const journal = String(r.org).split(", ")[0];
      x.role = `${x.role}, ${journal}`;
      x.role_id = `${x.role_id ?? r.role}, ${String(r.org_id ?? r.org).split(", ")[0]}`;
    }
    rows[id].roles.push(x);
  }
  for (const r of service.reviewer ?? []) for (const id of ids(r)) rows[id].roles.push({ kind: "reviewer", role: `Reviewer, ${r.name}`, role_id: `Mitra bestari, ${r.name}`, start: r.since, end: null, current: true });
  for (const r of funding.awards ?? []) for (const id of ids(r)) rows[id].roles.push({ kind: "honour", role: r.title, role_id: r.title_id, start: r.date ?? r.year, end: r.date ?? r.year, current: false });
  for (const r of funding.grants ?? []) for (const id of ids(r)) rows[id].roles.push({ kind: "grant", role: r.role ? `Grant: ${r.title}` : "Research grant", role_id: r.role ? `Hibah: ${r.title}` : "Hibah penelitian", start: r.start, end: r.end, current: false });
  // Consortium partners in funded projects: worked with, not a role they gave.
  for (const r of funding.grants ?? []) for (const id of [].concat(r.partners ?? [])) rows[id].projects++;
  // Travel paid by the host or a funder counts as trust: they paid to bring me there.
  for (const a of [...read("activities.yml"), ...read("visits.yml")]) for (const id of [].concat(a.funded_by ?? [])) {
    if (!a.date) continue;
    const what = a.event ? String(a.event) : String(a.title);
    rows[id].roles.push({ kind: "travel", role: `Travel funding: ${what}`, role_id: `Pembiayaan perjalanan: ${what}`, start: a.date.slice(0, 7), end: a.date.slice(0, 7), current: false });
  }

  const all = Object.values(rows);
  for (const r of all) {
    r.interacted = r.activities + r.visits + r.projects + r.roles.length > 0;
    r.trusted = r.roles.length > 0;
    r.weight = r.activities + r.visits + r.projects + r.roles.length;
  }
  const counted = all.filter((r) => !r.own);
  const summarise = (list) => ({
    total: list.length,
    byType: TYPES.map((t) => ({ type: t, n: list.filter((r) => r.type === t).length })).filter((x) => x.n),
    countries: [...new Set(list.map((r) => r.country))].sort((a, b) => (a === "ID" ? -1 : b === "ID" ? 1 : a.localeCompare(b))),
  });
  const sortRows = (list) => [...list].sort((a, b) => b.weight - a.weight || a.name.localeCompare(b.name));
  const group = (list) => TYPES.map((t) => ({ type: t, items: sortRows(list.filter((r) => r.type === t)) })).filter((g) => g.items.length);

  const interacted = counted.filter((r) => r.interacted);
  const trusted = counted.filter((r) => r.trusted);

  // Home-page logo carousel: institutions that worked with me at least CAROUSEL_MIN times,
  // most frequent first. Logo: src/assets/logos/<id>.* (added by hand) wins over
  // src/assets/logos/auto/<id>.* (saved by scripts/fetch-logos.mjs); without either the tile shows
  // the name. carousel: false in institutions.yml keeps an institution off the carousel.
  const logoDir = new URL("../assets/logos/", import.meta.url);
  const logoFile = (id) => {
    for (const sub of ["", "auto/"]) for (const x of ["svg", "png", "webp", "jpg"]) {
      if (fs.existsSync(new URL(`${sub}${id}.${x}`, logoDir))) return `/assets/logos/${sub}${id}.${x}`;
    }
    return null;
  };
  const carousel = sortRows(interacted.filter((r) => r.carousel !== false && r.weight >= CAROUSEL_MIN))
    .slice(0, CAROUSEL_MAX)
    .map((r) => ({
      id: r.id, name: r.name, name_en: r.name_en, short: r.short, type: r.type, country: r.country,
      weight: r.weight, events: r.activities + r.visits + r.projects, roles: r.roles.length, logo: logoFile(r.id),
    }));

  return {
    carousel,
    interacted: { ...summarise(interacted), groups: group(interacted) },
    trusted: { ...summarise(trusted), groups: group(trusted) },
  };
}
