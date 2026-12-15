// Downloads logos for the home-page carousel into src/assets/logos/auto/.
// Run by .github/workflows/logos.yml (the build itself never goes online for logos).
//
// For each carousel institution without a hand-made logo in src/assets/logos/:
//   1. Wikidata: the "logo image" (P154), else "seal image" (P158), of the Wikipedia article named in
//      wiki: "lang:Title" (default: the institution name on Indonesian Wikipedia for ID, English otherwise);
//      the file comes from Wikimedia Commons.
//   2. The lead image of that Wikipedia article, if its file name says logo, lambang, seal or emblem;
//      then the first such file anywhere in the article (this also finds logos kept on Wikipedia only).
//   Files named after a faculty, school or anniversary are skipped.
//   3. The official site in domain:: its apple-touch-icon or another icon of at least 96 px.
// logo_file: "Name.svg" (a Commons file) skips the search; logo_prop: P158 prefers the seal.
// Every saved file is listed in sources.json with where it came from, for review.
// Usage: node scripts/fetch-logos.mjs [--force] [id ...]
import fs from "node:fs";
import yaml from "js-yaml";
import reach from "../src/_data/reach.js";

const ROOT = new URL("../src/assets/logos/", import.meta.url);
const AUTO = new URL("auto/", ROOT);
const UA = "mtanzilmultazam-site-logo-fetcher/1.0 (https://github.com/tanzilmultazam/mtanzilmultazam)";
const MIN_PX = 96;

const args = process.argv.slice(2);
const force = args.includes("--force");
const only = args.filter((a) => !a.startsWith("--"));
const insts = yaml.load(fs.readFileSync(new URL("../src/_data/institutions.yml", import.meta.url), "utf8"));
fs.mkdirSync(AUTO, { recursive: true });
const sourcesFile = new URL("sources.json", AUTO);
const sources = fs.existsSync(sourcesFile) ? JSON.parse(fs.readFileSync(sourcesFile, "utf8")) : {};

const EXT = ["svg", "png", "webp", "jpg"];
const has = (dir, id) => EXT.some((x) => fs.existsSync(new URL(`${id}.${x}`, dir)));

async function get(url, accept = "*/*") {
  const res = await fetch(url, { headers: { "user-agent": UA, accept }, redirect: "follow", signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res;
}

// Width of a PNG, JPEG or WebP from its bytes; null if unknown.
function widthOf(buf) {
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) return buf.readUInt32BE(16);
  if (buf.length > 30 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
    const kind = buf.toString("ascii", 12, 16);
    if (kind === "VP8X") return 1 + buf.readUIntLE(24, 3);
    if (kind === "VP8 ") return buf.readUInt16LE(26) & 0x3fff;
    if (kind === "VP8L") return 1 + (((buf[22] & 0x3f) << 8) | buf[21]);
  }
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    for (let i = 2; i < buf.length - 9; ) {
      if (buf[i] !== 0xff) { i++; continue; }
      const m = buf[i + 1], len = buf.readUInt16BE(i + 2);
      if (m >= 0xc0 && m <= 0xc3) return buf.readUInt16BE(i + 7);
      i += 2 + len;
    }
  }
  return null;
}

function kindOf(buf, type = "") {
  const head = svgText(buf.subarray(0, 1024)).trimStart().toLowerCase();
  if (type.includes("svg") || head.startsWith("<svg") || (head.startsWith("<?xml") && head.includes("<svg"))) return "svg";
  if (buf.readUInt32BE(0) === 0x89504e47) return "png";
  if (buf.toString("ascii", 0, 4) === "RIFF") return "webp";
  if (buf[0] === 0xff && buf[1] === 0xd8) return "jpg";
  return null;
}

// Text of an SVG, also when it is saved as UTF-16 (some CorelDRAW exports), as UTF-8.
function svgText(buf) {
  if (buf[0] === 0xff && buf[1] === 0xfe) return buf.subarray(2, 2 + ((buf.length - 2) & ~1)).toString("utf16le");
  if (buf[0] === 0xfe && buf[1] === 0xff) return Buffer.from(buf.subarray(2, 2 + ((buf.length - 2) & ~1))).swap16().toString("utf16le");
  return buf.toString("utf8").replace(/^\uFEFF/, "");
}
// SVGs are shown with <img>, which runs no scripts, but strip them anyway.
const cleanSvg = (s) => s.replace(/(<\?xml[^>]*encoding=)["'][^"']*["']/i, '$1"UTF-8"')
  .replace(/<script[\s\S]*?<\/script>/gi, "").replace(/\son\w+="[^"]*"/gi, "");

function pickClaim(claims) {
  const live = (claims ?? []).filter((c) => c.rank !== "deprecated" && c.mainsnak?.datavalue && !c.qualifiers?.P582);
  return (live.find((c) => c.rank === "preferred") ?? live[0])?.mainsnak.datavalue.value ?? null;
}

// Wikipedia articles to try, as "lang:Title": wiki: (a string or a list), then the name on
// Indonesian (for ID) and English Wikipedia.
function titles(inst) {
  const own = [].concat(inst.wiki ?? []);
  const local = inst.country === "ID" ? [`id:${inst.name}`] : [];
  return [...new Set([...own, ...local, `en:${inst.name_en ?? inst.name}`])].map((t) => {
    const [lang, ...rest] = t.split(":");
    return { lang, title: rest.join(":") };
  });
}

// A file on Wikimedia Commons, or with a "lang:" prefix a file kept on one Wikipedia (often a logo
// uploaded there under fair use).
const commons = async (file, source) => {
  const m = file.match(/^([a-z]{2,3}):(.+)$/);
  const host = m ? `${m[1]}.wikipedia.org` : "commons.wikimedia.org";
  const name = (m ? m[2] : file).replace(/ /g, "_");
  const path = `https://${host}/wiki/Special:FilePath/${encodeURIComponent(name)}`;
  let res = await get(/\.svg$/i.test(name) ? path : `${path}?width=400`);
  let buf = Buffer.from(await res.arrayBuffer());
  // Very large SVGs (traced emblems) load slowly; take the 400 px PNG that Wikimedia renders instead.
  if (/\.svg$/i.test(name) && buf.length > 150_000) {
    res = await get(`${path}?width=400`);
    buf = Buffer.from(await res.arrayBuffer());
  }
  const where = m ? `${m[1]}.wikipedia` : "Wikimedia Commons";
  return { buf, type: res.headers.get("content-type") ?? "", source: `${source} · ${where}: File:${name.replace(/_/g, " ")}`, url: `https://${host}/wiki/File:${encodeURIComponent(name)}` };
};
// Logos of a faculty, school or event are not the institution's logo.
const NOT_MAIN = /fakultas|faculty|\bFEB\b|\bFH\b|school.of|dies.natalis|milad|anniversary|\bHUT\b/i;

// logo_file: a Commons file name chosen by hand.
async function fromCommonsFile(inst) {
  return inst.logo_file ? commons(inst.logo_file, "Chosen file") : null;
}

// Wikidata "logo image" (P154), else "seal image" (P158); logo_prop: P158 asks for the seal first.
async function fromWikidata(inst) {
  const props = inst.logo_prop ? [inst.logo_prop, "P154", "P158"] : ["P154", "P158"];
  for (const { lang, title } of titles(inst)) {
    const api = `https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims&sites=${lang}wiki&titles=${encodeURIComponent(title)}`;
    const data = await (await get(api, "application/json")).json();
    const entity = Object.values(data.entities ?? {}).find((e) => e.claims);
    if (!entity) continue;
    for (const p of props) {
      const file = pickClaim(entity.claims[p]);
      if (file && !NOT_MAIN.test(file)) return commons(file, `Wikidata ${entity.id} ${p}`);
    }
  }
  return null;
}

// The lead image of the Wikipedia article, only when its file name says it is a logo or emblem.
const LOGO_NAME = /logo|lambang|seal|emblem|coat.of.arms|crest|insignia|escudo|logotipo|герб|логотип/i;
async function fromWikipedia(inst) {
  for (const { lang, title } of titles(inst)) {
    const api = `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=pageimages&piprop=name&titles=${encodeURIComponent(title)}`;
    const data = await (await get(api, "application/json")).json();
    const page = Object.values(data.query?.pages ?? {})[0];
    if (page?.pageimage && LOGO_NAME.test(page.pageimage) && !NOT_MAIN.test(page.pageimage)) return commons(page.pageimage.replace(/_/g, " "), `${lang}.wikipedia: ${page.title}`);
  }
  return null;
}

// Any file used in the article whose name says logo or lambang (also non-free logos, which the
// lead-image lookup leaves out); the first one, which is usually the infobox logo.
async function fromArticleImages(inst) {
  for (const { lang, title } of titles(inst)) {
    const api = `https://${lang}.wikipedia.org/w/api.php?action=parse&format=json&redirects=1&prop=images&page=${encodeURIComponent(title)}`;
    const data = await (await get(api, "application/json")).json();
    const file = (data.parse?.images ?? []).find((f) => LOGO_NAME.test(f) && !NOT_MAIN.test(f) && !/flag|bendera|commons-logo|wiki|symbol_|icon/i.test(f));
    if (file) return commons(`${lang}:${file}`, `${lang}.wikipedia article: ${data.parse.title}`);
  }
  return null;
}

async function fromSite(inst) {
  if (!inst.domain) return null;
  const home = await get(`https://${inst.domain}/`, "text/html");
  const base = home.url;
  const html = await home.text();
  const cands = [];
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    const rel = (tag.match(/\brel=["']?([^"'>]+)/i)?.[1] ?? "").toLowerCase();
    const href = tag.match(/\bhref=["']?([^"'\s>]+)/i)?.[1];
    if (!href || !rel.includes("icon") || rel.includes("mask-icon")) continue;
    const size = Number(tag.match(/\bsizes=["']?(\d+)x\d+/i)?.[1] ?? (rel.includes("apple-touch-icon") ? 180 : 0));
    const isSvg = /\.svg(\?|$)/i.test(href) || /image\/svg/i.test(tag);
    cands.push({ href: new URL(href.replace(/&amp;/g, "&"), base).href, size: isSvg ? 1000 : size });
  }
  cands.push({ href: new URL("/apple-touch-icon.png", base).href, size: 180 });
  cands.sort((a, b) => b.size - a.size);
  for (const c of cands) {
    try {
      const res = await get(c.href, "image/*");
      const buf = Buffer.from(await res.arrayBuffer());
      const kind = kindOf(buf, res.headers.get("content-type") ?? "");
      if (!kind) continue;
      if (kind !== "svg" && (widthOf(buf) ?? 0) < MIN_PX) continue;
      return { buf, type: res.headers.get("content-type") ?? "", source: `Site icon of ${inst.domain}`, url: c.href };
    } catch { /* next candidate */ }
  }
  return null;
}

const report = [];
for (const row of reach().carousel) {
  const id = row.id;
  if (only.length && !only.includes(id)) continue;
  if (has(ROOT, id)) { report.push(`${id}: own file, skipped`); continue; }
  if (has(AUTO, id) && !force) { report.push(`${id}: already fetched`); continue; }
  const inst = insts[id];
  let got = null;
  for (const step of [fromCommonsFile, fromWikidata, fromWikipedia, fromArticleImages, fromSite]) {
    try { got = await step(inst); } catch (e) { report.push(`${id}: ${step.name} failed (${e.message})`); }
    if (got) {
      const kind = kindOf(got.buf, got.type);
      if (!kind || (kind !== "svg" && (widthOf(got.buf) ?? MIN_PX) < MIN_PX)) { got = null; continue; }
      for (const x of EXT) fs.rmSync(new URL(`${id}.${x}`, AUTO), { force: true });
      const data = kind === "svg" ? cleanSvg(svgText(got.buf)) : got.buf;
      fs.writeFileSync(new URL(`${id}.${kind}`, AUTO), data);
      sources[id] = { file: `${id}.${kind}`, source: got.source, url: got.url, fetched: new Date().toISOString().slice(0, 10) };
      report.push(`${id}: ${got.source}`);
      break;
    }
  }
  if (!got) report.push(`${id}: no logo found, the carousel shows the name`);
  await new Promise((r) => setTimeout(r, 300));
}
fs.writeFileSync(sourcesFile, JSON.stringify(Object.fromEntries(Object.entries(sources).sort()), null, 2) + "\n");
console.log(report.join("\n"));
