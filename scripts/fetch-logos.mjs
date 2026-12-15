// Downloads logos for the home-page carousel into src/assets/logos/auto/.
// Run by .github/workflows/logos.yml (the build itself never goes online for logos).
//
// For each carousel institution without a hand-made logo in src/assets/logos/:
//   1. Wikidata: the "logo image" (P154), else "seal image" (P158), of the Wikipedia article named in
//      wiki: "lang:Title" (default: the institution name on Indonesian Wikipedia for ID, English otherwise);
//      the file comes from Wikimedia Commons.
//   2. The official site in domain:: its apple-touch-icon or another icon of at least 96 px.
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
  const head = buf.toString("utf8", 0, 512).trimStart().toLowerCase();
  if (type.includes("svg") || head.startsWith("<svg") || (head.startsWith("<?xml") && head.includes("<svg"))) return "svg";
  if (buf.readUInt32BE(0) === 0x89504e47) return "png";
  if (buf.toString("ascii", 0, 4) === "RIFF") return "webp";
  if (buf[0] === 0xff && buf[1] === 0xd8) return "jpg";
  return null;
}

// SVGs are shown with <img>, which runs no scripts, but strip them anyway.
const cleanSvg = (s) => s.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/\son\w+="[^"]*"/gi, "");

function pickClaim(claims) {
  const live = (claims ?? []).filter((c) => c.rank !== "deprecated" && c.mainsnak?.datavalue && !c.qualifiers?.P582);
  return (live.find((c) => c.rank === "preferred") ?? live[0])?.mainsnak.datavalue.value ?? null;
}

async function fromWikidata(inst) {
  const [lang, ...rest] = (inst.wiki ?? `${inst.country === "ID" ? "id" : "en"}:${inst.country === "ID" ? inst.name : inst.name_en ?? inst.name}`).split(":");
  const title = rest.join(":");
  const api = `https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims&sites=${lang}wiki&titles=${encodeURIComponent(title)}`;
  const data = await (await get(api, "application/json")).json();
  const entity = Object.values(data.entities ?? {}).find((e) => e.claims);
  if (!entity) return null;
  const file = pickClaim(entity.claims.P154) ?? pickClaim(entity.claims.P158);
  if (!file) return null;
  const svg = /\.svg$/i.test(file);
  const url = `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file.replace(/ /g, "_"))}${svg ? "" : "?width=400"}`;
  const res = await get(url);
  const buf = Buffer.from(await res.arrayBuffer());
  return { buf, type: res.headers.get("content-type") ?? "", source: `Wikidata ${entity.id} · Wikimedia Commons: File:${file}`, url: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g, "_"))}` };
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
  for (const step of [fromWikidata, fromSite]) {
    try { got = await step(inst); } catch (e) { report.push(`${id}: ${step.name} failed (${e.message})`); }
    if (got) {
      const kind = kindOf(got.buf, got.type);
      if (!kind || (kind !== "svg" && (widthOf(got.buf) ?? MIN_PX) < MIN_PX)) { got = null; continue; }
      for (const x of EXT) fs.rmSync(new URL(`${id}.${x}`, AUTO), { force: true });
      const data = kind === "svg" ? cleanSvg(got.buf.toString("utf8")) : got.buf;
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
