// Checks the data files before every build. The build stops if any check fails,
// so a typo never reaches the public site.
import fs from "node:fs";
import yaml from "js-yaml";

const dir = new URL("../src/_data/", import.meta.url);
const load = (f) => yaml.load(fs.readFileSync(new URL(f, dir), "utf8"));
const errors = [];
const err = (file, id, msg) => errors.push(`${file} [${id ?? "?"}]: ${msg}`);
const DATE = /^\d{4}(-\d{2})?$/;
const okDate = (v) => v === null || v === undefined || DATE.test(String(v));

const pubs = load("publications.yml");
const INSTS = load("institutions.yml");
const TYPES = ["journal-article", "conference-paper", "book", "chapter", "preprint"];
const STATUS = ["published", "in press", "accepted", "under review"];
const seen = new Set(), dois = new Set();
for (const p of pubs) {
  for (const k of ["id", "type", "title", "authors", "year", "status"]) if (p[k] === undefined || p[k] === "") err("publications.yml", p.id, `missing ${k}`);
  if (seen.has(p.id)) err("publications.yml", p.id, "duplicate id"); seen.add(p.id);
  if (!TYPES.includes(p.type)) err("publications.yml", p.id, `unknown type "${p.type}"`);
  if (!STATUS.includes(p.status)) err("publications.yml", p.id, `unknown status "${p.status}"`);
  for (const id of [].concat(p.coauthor_inst ?? [])) if (!INSTS[id]) err("publications.yml", p.id, `coauthor_inst "${id}" is not in institutions.yml`);
  if (p.coauthor_inst !== undefined && !["scopus", "publisher", "book-biodata"].includes(p.coauthor_source)) err("publications.yml", p.id, "coauthor_source must be scopus | publisher | book-biodata");
  if (p.field !== undefined) err("publications.yml", p.id, "field: is replaced by topics: [business | cyber | scholcomm]; leave topics out for interdisciplinary work");
  if (!Array.isArray(p.authors) || !p.authors.some((a) => a.startsWith("Multazam,"))) err("publications.yml", p.id, "authors must be a list that includes Multazam, M. T.");
  if (p.doi) {
    if (!/^10\.\d{4,9}\/\S+$/.test(p.doi)) err("publications.yml", p.id, `DOI looks malformed: ${p.doi}`);
    if (dois.has(p.doi.toLowerCase())) err("publications.yml", p.id, `duplicate DOI ${p.doi}`);
    dois.add(p.doi.toLowerCase());
  }
  if (!Number.isInteger(p.year)) err("publications.yml", p.id, "year must be a number like 2024");
}

const checkRoles = (file, list) => {
  for (const r of list ?? []) {
    if (!r.id) err(file, r.title ?? r.role, "missing id");
    if (!okDate(r.start) || !okDate(r.end)) err(file, r.id, "dates must be YYYY or YYYY-MM");
    if (r.start && r.end && String(r.end) < String(r.start)) err(file, r.id, "end is before start");
  }
};
checkRoles("positions.yml", load("positions.yml"));
checkRoles("education.yml", load("education.yml"));
const service = load("service.yml");
for (const g of ["governance", "community", "editorial", "advisory"]) checkRoles(`service.yml ${g}`, service[g]);
const funding = load("funding.yml");
checkRoles("funding.yml grants", funding.grants);

const places = load("places.yml");
const countries = load("countries.yml");
const cityNames = new Set(places.map((p) => p.name));
for (const p of places) {
  if (!countries[p.country]) err("places.yml", p.name, `country code ${p.country} is not in countries.yml`);
  if (typeof p.lat !== "number" || typeof p.lon !== "number") err("places.yml", p.name, "lat and lon must be numbers");
}
const DAY = /^\d{4}(-\d{2}(-\d{2})?)?$/;
const actIds = new Set();
for (const a of load("activities.yml")) {
  if (!a.id || !a.title || !a.date) err("activities.yml", a.id, "needs id, title and date");
  if (actIds.has(a.id)) err("activities.yml", a.id, "duplicate id"); actIds.add(a.id);
  if (typeof a.date !== "string" || !DAY.test(a.date)) err("activities.yml", a.id, "date must be a quoted 'YYYY', 'YYYY-MM' or 'YYYY-MM-DD'");
  if (!["keynote", "invited-talk", "presentation", "workshop", "lecture", "meeting"].includes(a.type)) err("activities.yml", a.id, `unknown type "${a.type}"`);
  if (!["international", "national", "local"].includes(a.scope)) err("activities.yml", a.id, "scope must be international, national or local");
  if (![null, undefined, "online", "hybrid"].includes(a.mode)) err("activities.yml", a.id, "mode must be online, hybrid or empty");
  if (a.city && !cityNames.has(a.city)) err("activities.yml", a.id, `city "${a.city}" is not in places.yml`);
  for (const c of a.countries ?? []) if (!countries[c]) err("activities.yml", a.id, `country code ${c} is not in countries.yml`);
}
for (const v of load("visits.yml")) {
  for (const c of v.cities ?? []) if (!cityNames.has(c)) err("visits.yml", v.id, `city "${c}" is not in places.yml`);
}
for (const t of load("testimonials.yml") ?? []) {
  if (!t.id || !t.name || !t.quote) err("testimonials.yml", t.id, "needs id, name and quote");
  if (t.verified === true && !t.consent) err("testimonials.yml", t.id, "a verified testimonial needs a consent record");
  if (t.country && !countries[t.country]) err("testimonials.yml", t.id, `country code ${t.country} is not in countries.yml`);
}
// Institution links: every inst id must exist in institutions.yml.
const insts = load("institutions.yml");
const INST_TYPES = ["univ", "gov", "assoc", "intl", "corp"];
for (const [id, i] of Object.entries(insts)) {
  if (!i.name) err("institutions.yml", id, "missing name");
  if (!INST_TYPES.includes(i.type)) err("institutions.yml", id, `type must be one of ${INST_TYPES.join(", ")}`);
  if (!countries[i.country]) err("institutions.yml", id, `country code ${i.country} is not in countries.yml`);
}
// Carousel logos: src/assets/logos/<id>.svg|png|webp, where <id> is a key in institutions.yml.
const logoDir = new URL("../src/assets/logos/", import.meta.url);
if (fs.existsSync(logoDir)) for (const f of fs.readdirSync(logoDir)) {
  if (f.startsWith(".") || f === "auto") continue;
  const m = f.match(/^(.+)\.(svg|png|webp|jpg)$/);
  if (!m) err("assets/logos", f, "logo must be .svg, .png, .webp or .jpg, named after the institution id");
  else if (!insts[m[1]]) err("assets/logos", f, `"${m[1]}" is not an id in institutions.yml`);
}
const checkInst = (file, rec) => {
  for (const id of [].concat(rec.inst ?? [])) if (!insts[id]) err(file, rec.id ?? rec.name, `inst "${id}" is not in institutions.yml`);
};
for (const a of load("activities.yml")) {
  checkInst("activities.yml", a);
  for (const id of [].concat(a.funded_by ?? [])) if (!insts[id]) err("activities.yml", a.id, `funded_by "${id}" is not in institutions.yml`);
}
for (const v of load("visits.yml")) {
  checkInst("visits.yml", v);
  for (const id of [].concat(v.funded_by ?? [])) if (!insts[id]) err("visits.yml", v.id, `funded_by "${id}" is not in institutions.yml`);
}
for (const r of load("positions.yml")) checkInst("positions.yml", r);
for (const g of ["governance", "community", "editorial", "advisory", "reviewer"]) for (const r of service[g] ?? []) checkInst(`service.yml ${g}`, r);
for (const g of ["grants", "awards"]) for (const r of funding[g] ?? []) {
  checkInst(`funding.yml ${g}`, r);
  for (const id of [].concat(r.partners ?? [])) if (!insts[id]) err(`funding.yml ${g}`, r.id, `partner "${id}" is not in institutions.yml`);
}

// Photos: both sizes exist, and the linked talk or visit exists.
const actIdSet = new Set(load("activities.yml").map((a) => a.id));
const visitIdSet = new Set(load("visits.yml").map((v) => v.id));
for (const p of load("photos.yml") ?? []) {
  for (const suffix of ["", "-640"]) {
    if (!fs.existsSync(new URL(`../src/assets/photos/${p.file}${suffix}.jpg`, import.meta.url))) err("photos.yml", p.file, `missing src/assets/photos/${p.file}${suffix}.jpg`);
  }
  if (!["event", "candid"].includes(p.kind)) err("photos.yml", p.file, "kind must be event or candid");
  if (p.activity && !actIdSet.has(p.activity)) err("photos.yml", p.file, `activity "${p.activity}" not found`);
  if (p.visit && !visitIdSet.has(p.visit)) err("photos.yml", p.file, `visit "${p.visit}" not found`);
  if (!p.caption) err("photos.yml", p.file, "needs a caption (it is also the alt text)");
}

// Research areas: videos and writing are grouped under these keys.
const topicKeys = new Set((load("profile.yml").research_focus ?? []).map((f) => f.key));
for (const f of load("profile.yml").research_focus ?? []) if (!f.key) err("profile.yml research_focus", f.title, "missing key");
// topics: optional list of area keys, main area first, no repeats.
const checkTopics = (file, id, rec) => {
  if (rec.topic !== undefined) err(file, id, "use topics: [key, ...] instead of topic:");
  if (rec.topics === undefined) return;
  if (!Array.isArray(rec.topics) || !rec.topics.length) return err(file, id, "topics must be a list such as [cyber] or [cyber, business]");
  for (const t of rec.topics) if (!topicKeys.has(t)) err(file, id, `topic "${t}" must be one of ${[...topicKeys].join(", ")}`);
  if (new Set(rec.topics).size !== rec.topics.length) err(file, id, "a topic is listed twice");
};

for (const a of load("activities.yml")) checkTopics("activities.yml", a.id, a);
for (const p of pubs) checkTopics("publications.yml", p.id, p);

// Videos: well-formed YouTube IDs, known talks, no duplicates.
const ytSeen = new Set();
for (const v of load("videos.yml") ?? []) {
  if (!/^[A-Za-z0-9_-]{11}$/.test(v.youtube ?? "")) err("videos.yml", v.youtube, "youtube must be the 11-character ID after watch?v=");
  if (ytSeen.has(v.youtube)) err("videos.yml", v.youtube, "duplicate video"); ytSeen.add(v.youtube);
  if (!v.title) err("videos.yml", v.youtube, "missing title");
  if (v.date !== undefined && (typeof v.date !== "string" || !DAY.test(v.date))) err("videos.yml", v.youtube, "date must be a quoted 'YYYY', 'YYYY-MM' or 'YYYY-MM-DD'");
  if (v.activity && !actIdSet.has(v.activity)) err("videos.yml", v.youtube, `activity "${v.activity}" not found`);
  checkTopics("videos.yml", v.youtube, v);
  if (v.publication && !seen.has(v.publication)) err("videos.yml", v.youtube, `publication "${v.publication}" not found in publications.yml`);
}

// Writing: front matter of every Markdown file in src/posts/.
const postsDir = new URL("../src/posts/", import.meta.url);
const postSlugs = new Set(fs.existsSync(postsDir) ? fs.readdirSync(postsDir).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3)) : []);
for (const slug of postSlugs) {
  const text = fs.readFileSync(new URL(`${slug}.md`, postsDir), "utf8");
  const fm = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!fm) { err("src/posts", slug, "must start with front matter between --- lines"); continue; }
  let d; try { d = yaml.load(fm[1]) ?? {}; } catch (e) { err("src/posts", slug, `front matter is not valid YAML: ${e.message.split("\n")[0]}`); continue; }
  const date = d.date instanceof Date ? d.date.toISOString().slice(0, 10) : String(d.date ?? "");
  if (!d.title) err("src/posts", slug, "missing title");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) err("src/posts", slug, "date must be YYYY-MM-DD");
  if (!["id", "en"].includes(d.lang)) err("src/posts", slug, "lang must be id or en");
  if (!d.summary) err("src/posts", slug, "missing summary (one or two sentences; it is shown in the list and in search results)");
  if (d.external_url && !/^https?:\/\//.test(d.external_url)) err("src/posts", slug, "external_url must start with https://");
  if (d.external_url && !d.outlet) err("src/posts", slug, "a piece published elsewhere needs outlet (where it was published)");
  if (!d.external_url && !fm[2].trim()) err("src/posts", slug, "has no text; add the text or external_url");
  if (d.activity && !actIdSet.has(d.activity)) err("src/posts", slug, `activity "${d.activity}" not found`);
  if (d.doi && !/^10\.\d{4,9}\/\S+$/.test(d.doi)) err("src/posts", slug, `DOI looks malformed: ${d.doi}`);
  if (d.translation && !postSlugs.has(d.translation)) err("src/posts", slug, `translation "${d.translation}" is not a file in src/posts/`);
  checkTopics("src/posts", slug, d);
  if (d.tags !== undefined) err("src/posts", slug, "use topics: instead of tags: (tags is reserved by the site builder)");
}

for (const m of load("metrics.yml")) {
  if (!m.source || !m.retrieved) err("metrics.yml", m.id, "every metric needs source and retrieved");
}

// Books page: every entry points to a book with a DOI and states its licence.
const licenses = load("i18n.yml").licenses ?? {};
for (const b of load("books.yml") ?? []) {
  const p = pubs.find((x) => x.id === b.publication);
  if (!p || p.type !== "book") err("books.yml", b.publication, "publication must be the id of a book in publications.yml");
  else if (!p.doi) err("books.yml", b.publication, "the book needs a doi in publications.yml");
  if (!licenses[b.license]) err("books.yml", b.publication, `license must be one of ${Object.keys(licenses).join(", ")}`);
  if (!b.summary?.en || !b.summary?.id) err("books.yml", b.publication, "summary needs en and id");
  if (b.print_url && !/^https:\/\//.test(b.print_url)) err("books.yml", b.publication, "print_url must start with https://");
  if (b.cover && !fs.existsSync(new URL(`../src/assets/books/${b.cover}`, import.meta.url))) err("books.yml", b.publication, `missing src/assets/books/${b.cover}`);
}

const warnings = [];
const pressIds = new Set();
for (const pr of load("press.yml") ?? []) {
  for (const k of ["id", "outlet", "outlet_type", "title", "date", "url", "summary", "summary_id"]) if (!pr[k]) err("press.yml", pr.id, `missing ${k}`);
  if (pressIds.has(pr.id)) err("press.yml", pr.id, "duplicate id"); pressIds.add(pr.id);
  if (!["organization", "media", "institution", "blog"].includes(pr.outlet_type)) err("press.yml", pr.id, `unknown outlet_type "${pr.outlet_type}"`);
  if (typeof pr.date !== "string" || !DAY.test(pr.date)) err("press.yml", pr.id, "date must be quoted 'YYYY-MM-DD' (or 'YYYY-MM' when the page shows no day)");
  if (pr.activity && !actIdSet.has(pr.activity)) err("press.yml", pr.id, `activity "${pr.activity}" not found`);
  for (const aw of [].concat(pr.award ?? [])) if (!(funding.awards ?? []).some((a) => a.id === aw)) err("press.yml", pr.id, `award "${aw}" not found in funding.yml`);
  if (/umsida\.ac\.id/.test(pr.url ?? "")) err("press.yml", pr.id, "UMSIDA's own releases are not press coverage");
  if (!["id", "en"].includes(pr.lang)) err("press.yml", pr.id, "lang must be id or en");
  if (pr.perma && !/^https:\/\/perma\.cc\/[A-Z0-9]{4}-[A-Z0-9]{4}\/?$/.test(pr.perma)) err("press.yml", pr.id, "perma must look like https://perma.cc/ABCD-1234");
  if (pr.wayback && !/^https?:\/\/web\.archive\.org\/web\/\d{4,14}[a-z_]*\/\S+$/.test(pr.wayback)) err("press.yml", pr.id, "wayback must look like https://web.archive.org/web/20261201073210/https://...");
  if (pr.archive !== undefined) err("press.yml", pr.id, "use perma: and wayback: instead of archive:");
}
if (warnings.length) console.warn(`Data check warnings (${warnings.length}):\n- ` + warnings.join("\n- "));

if (errors.length) {
  console.error(`Data check failed (${errors.length}):\n- ` + errors.join("\n- "));
  process.exit(1);
}
console.log(`Data check passed: ${pubs.length} publications, ${seen.size} ids, ${dois.size} DOIs.`);
