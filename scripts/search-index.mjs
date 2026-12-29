// Builds the site search index with Pagefind after Eleventy has written _site.
// Pages are indexed from their <main>. The long lists (publications, talks, visits, videos, press,
// awards) are left out of the page text (data-pagefind-ignore in the templates) and indexed here
// as one record per item instead, so a result opens the item itself, e.g. /talks/#act-arsip-t05.
import fs from "node:fs";
import yaml from "js-yaml";
import * as pagefind from "pagefind";

const load = (f) => yaml.load(fs.readFileSync(new URL(`../src/_data/${f}`, import.meta.url), "utf8")) ?? [];
const i18n = load("i18n.yml");
const insts = load("institutions.yml");
// URLs are root-relative; the search page adds the GitHub Pages path prefix (PagefindUI baseUrl).
const url = (lang, path, id) => `${lang === "id" ? "/id" : ""}${path}#${id}`;
const join = (...xs) => xs.flat().filter(Boolean).join(" · ");
const pick = (o, lang, base) => (lang === "id" ? o[`${base}_id`] ?? o[base] : o[`${base}_en`] ?? o[base]);
const instNames = (ids) => [].concat(ids ?? []).map((k) => insts[k]?.name).filter(Boolean);

const { index } = await pagefind.createIndex({});
const dir = await index.addDirectory({ path: "_site" });
if (dir.errors.length) console.error(dir.errors);

let n = 0;
const add = async (lang, path, id, title, content, section) => {
  const r = await index.addCustomRecord({
    url: url(lang, path, id),
    content: content || title,
    language: lang,
    meta: lang === "id" ? { title, bagian: section } : { title, section },
  });
  if (r.errors.length) console.error(id, r.errors);
  n++;
};

for (const lang of ["en", "id"]) {
  const nav = (k) => i18n.nav[k][lang];
  for (const p of load("publications.yml")) {
    const authors = [].concat(p.authors ?? p.editors ?? []);
    await add(lang, "/publications/", p.id, p.title,
      join(p.title, p.title_en, authors, p.container, p.publisher, String(p.year ?? ""), p.doi && `DOI ${p.doi}`), nav("publications"));
  }
  for (const a of load("activities.yml")) {
    const title = pick(a, lang, "title") || a.event;
    await add(lang, "/talks/", a.id, title,
      join(a.title, a.title_en, a.event, a.host, instNames(a.inst), a.city, String(a.date ?? "")), nav("talks"));
  }
  for (const v of load("visits.yml")) {
    await add(lang, "/talks/", v.id, pick(v, lang, "title"),
      join(v.title, v.title_id, pick(v, lang, "summary"), instNames(v.inst), v.cities, String(v.date ?? "")), nav("talks"));
  }
  for (const v of load("videos.yml")) {
    await add(lang, "/photos/", `v-${v.youtube}`, v.title,
      join(v.title, v.title_en, v.channel, v.keywords, String(v.date ?? ""), "video YouTube"), `${nav("photos")} · Video`);
  }
  for (const pr of load("press.yml")) {
    await add(lang, "/photos/", pr.id, pr.title,
      join(pr.title, pr.outlet, pick(pr, lang, "summary"), String(pr.date ?? "")), `${nav("photos")} · ${lang === "id" ? "Berita" : "Press"}`);
  }
  for (const r of load("ip.yml")) {
    await add(lang, "/publications/", r.id, r.title,
      join(r.title, r.title_en, r.creators, r.holder, r.application, r.record, "hak cipta copyright HKI"), lang === "id" ? "Pencatatan hak cipta" : "Registered copyright");
  }
  for (const aw of load("funding.yml").awards ?? []) {
    await add(lang, "/experience/", aw.id, pick(aw, lang, "title"),
      join(aw.title, aw.title_id, aw.org, instNames(aw.inst), pick(aw, lang, "note"), String(aw.date ?? aw.year ?? "")), nav("experience"));
  }
}

await index.writeFiles({ outputPath: "_site/pagefind" });
console.log(`Search index: ${dir.page_count} pages and ${n} items.`);
await pagefind.close();
