import fs from "node:fs";
import yaml from "js-yaml";
import { HtmlBasePlugin } from "@11ty/eleventy";
import { renderMap, renderCoauthorMap, renderReportMap } from "./lib/geo.js";

const ME = /^Multazam,/;
const i18n = yaml.load(fs.readFileSync(new URL("./src/_data/i18n.yml", import.meta.url), "utf8"));

// "2023-03" -> "Mar 2023" (en) or "Mar 2023" / "Agu 2023" (id); 2016 -> "2016"; null -> ""
function formatDate(value, lang = "en") {
  if (value === null || value === undefined || value === "") return "";
  const s = value instanceof Date ? value.toISOString().slice(0, 10) : String(value);
  const m = s.match(/^(\d{4})(?:-(\d{2}))?/);
  if (!m) return s;
  const months = i18n.months[lang] ?? i18n.months.en;
  return m[2] ? `${months[Number(m[2]) - 1]} ${m[1]}` : m[1];
}

function yearOf(value) {
  const m = String(value ?? "").match(/^(\d{4})/);
  return m ? Number(m[1]) : null;
}

// Pick the text for a language: a string, an { en, id } object, or nothing.
function pick(value, lang) {
  if (value === null || value === undefined) return "";
  if (typeof value === "object" && !Array.isArray(value) && ("en" in value || "id" in value)) {
    return value[lang] ?? value.en ?? "";
  }
  return value;
}

export default function (eleventyConfig) {
  eleventyConfig.addDataExtension("yml,yaml", (contents) => yaml.load(contents));
  eleventyConfig.addPlugin(HtmlBasePlugin);
  eleventyConfig.addPassthroughCopy({ "src/assets": "assets" });
  eleventyConfig.addWatchTarget("./lib/");
  // Copy only the flags the site uses.
  const countries = yaml.load(fs.readFileSync(new URL("./src/_data/countries.yml", import.meta.url), "utf8"));
  for (const code of Object.keys(countries)) {
    eleventyConfig.addPassthroughCopy({ [`node_modules/flag-icons/flags/4x3/${code.toLowerCase()}.svg`]: `assets/flags/${code.toLowerCase()}.svg` });
  }

  // {% worldMap geo, "asia", lang %} -> static SVG map
  eleventyConfig.addShortcode("worldMap", (geo, view, lang) => {
    const countries2 = Object.fromEntries(geo.countries.map((c) => [c.code, c]));
    return renderMap(geo, view, lang, {
      mapTitle: i18n.map_title[lang],
      country: (code) => countries2[code]?.[lang] ?? code,
      talks: (n) => (n === 1 ? i18n.map_talk_one[lang] : i18n.map_talks[lang].replace("{n}", n)),
      remote: i18n.map_remote[lang],
      visit: i18n.map_visit[lang],
    });
  });

  // {% coauthorMap coauthors.byCountry, lang %} -> static SVG map of co-authors' countries
  eleventyConfig.addShortcode("coauthorMap", (rows, lang) => renderCoauthorMap(rows, {
    title: i18n.collab_map_title[lang],
    country: (code) => countries[code]?.[lang] ?? code,
    summary: (r) => i18n.collab_map_row[lang].replace("{i}", r.institutions).replace("{w}", r.works),
  }));

  // {% reportMap r.byCountry, lang %} -> map of the countries where the year's talks took place
  eleventyConfig.addShortcode("reportMap", (rows, lang) => renderReportMap(rows, {
    title: i18n.report_map[lang],
    country: (code) => countries[code]?.[lang] ?? code,
    talks: (n) => (n === 1 ? i18n.map_talk_one[lang] : i18n.map_talks[lang].replace("{n}", n)),
  }));

  eleventyConfig.addFilter("date", formatDate);
  // Writing dates: "2026-12-03" or a Date -> "3 Dec 2026" / "3 Des 2026"
  const isoDay = (value) => (value instanceof Date ? value.toISOString().slice(0, 10) : String(value ?? "").slice(0, 10));
  eleventyConfig.addFilter("isoDay", isoDay);
  eleventyConfig.addFilter("dayDate", (value, lang = "en") => {
    const m = isoDay(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return formatDate(value, lang);
    const months = i18n.months[lang] ?? i18n.months.en;
    return `${Number(m[3])} ${months[Number(m[2]) - 1]} ${m[1]}`;
  });
  eleventyConfig.addFilter("year", yearOf);

  // Localized text: {{ profile.intro | L(lang) }}
  eleventyConfig.addFilter("L", pick);
  // Localized field of a record: {{ r | tr("title", lang) }} reads title_id on the Indonesian site.
  eleventyConfig.addFilter("tr", (item, field, lang) => {
    if (!item) return "";
    if (lang === "id" && item[`${field}_id`]) return item[`${field}_id`];
    return pick(item[field], lang);
  });
  // "{n} of {t}" -> fills placeholders
  eleventyConfig.addFilter("fmt", (text, values = {}) =>
    String(text).replace(/\{(\w+)\}/g, (_, k) => (k in values ? values[k] : `{${k}}`)));
  // Path for a language: "/publications/" -> "/id/publications/" on the Indonesian site.
  eleventyConfig.addFilter("lurl", (path, lang) => (lang === "id" ? `/id${path}` : path));
  // The same page in the other language.
  eleventyConfig.addFilter("otherLang", (url) => (url.startsWith("/id/") ? url.slice(3) : `/id${url}`));

  // "Jun 2013 – present", "2014 – 2018", "2008"
  eleventyConfig.addFilter("period", (start, end, lang = "en") => {
    const now = i18n.present[lang] ?? "present";
    const a = formatDate(start, lang);
    const b = end === null || end === undefined ? now : formatDate(end, lang);
    if (!a) return b === now ? "" : b;
    return a === b ? a : `${a} – ${b}`;
  });

  eleventyConfig.addFilter("isCurrent", (item) => item.end === null || item.end === undefined);

  // APA 7 author list with the site owner in bold.
  eleventyConfig.addFilter("apaAuthors", (authors = []) => {
    const marked = authors.map((a) => (ME.test(a) ? `<strong>${a}</strong>` : a));
    if (marked.length === 1) return marked[0];
    if (marked.length <= 20) return `${marked.slice(0, -1).join(", ")}, &amp; ${marked.at(-1)}`;
    return `${marked.slice(0, 19).join(", ")}, … ${marked.at(-1)}`;
  });

  eleventyConfig.addFilter("groupByYear", (items, key = "year") => {
    const groups = new Map();
    for (const it of items) {
      const y = yearOf(it[key]) ?? "—";
      if (!groups.has(y)) groups.set(y, []);
      groups.get(y).push(it);
    }
    return [...groups.entries()].sort((a, b) => Number(b[0]) - Number(a[0]));
  });

  eleventyConfig.addFilter("sortByDate", (items, key = "date") =>
    [...items].sort((a, b) => String(b[key] ?? "").localeCompare(String(a[key] ?? ""))));

  eleventyConfig.addFilter("sortByStart", (items) =>
    [...items].sort((a, b) => {
      // roles that are current or have a term running beyond this year come first
      const now = new Date().getFullYear();
      const live = (r) => (r.end === null || r.end === undefined || (yearOf(r.end) ?? 0) > now ? 1 : 0);
      const ca = live(a), cb = live(b);
      if (ca !== cb) return cb - ca;
      return String(b.start ?? "").localeCompare(String(a.start ?? ""));
    }));

  eleventyConfig.addFilter("where", (items, key, value) => items.filter((i) => i[key] === value));
  // Videos and writing can belong to several research areas (topics: [cyber, business]).
  // Collection items keep their fields under .data, plain data entries do not.
  const topicsOf = (i) => [].concat((i.data ? i.data.topics : i.topics) ?? []);
  eleventyConfig.addFilter("inTopic", (items, key) =>
    (items || []).filter((i) => (key ? topicsOf(i).includes(key) : topicsOf(i).length === 0)));
  eleventyConfig.addFilter("topicsOf", topicsOf);
  eleventyConfig.addFilter("whereIn", (items, key, values) => items.filter((i) => values.includes(i[key])));
  eleventyConfig.addFilter("limit", (items, n) => items.slice(0, n));
  eleventyConfig.addFilter("count", (items, key, value) => items.filter((i) => i[key] === value).length);
  eleventyConfig.addFilter("sameAs", (profile) => [
    ...profile.identifiers.map((i) => i.url),
    ...profile.links.filter((l) => l.label === "LinkedIn").map((l) => l.url),
  ]);
  eleventyConfig.addFilter("json", (value) => JSON.stringify(value));
  // OpenURL ContextObject in Span (COinS), so the Zotero browser extension can save each work.
  eleventyConfig.addFilter("coins", (p) => {
    const kev = [["ctx_ver", "Z39.88-2004"]];
    const book = p.type === "book";
    kev.push(["rft_val_fmt", book ? "info:ofi/fmt:kev:mtx:book" : "info:ofi/fmt:kev:mtx:journal"]);
    kev.push(["rft.genre", book ? "book" : p.type === "conference-paper" ? "proceeding" : "article"]);
    kev.push([book ? "rft.btitle" : "rft.atitle", p.title]);
    if (!book && p.container) kev.push(["rft.jtitle", p.container]);
    if (book && p.container) kev.push(["rft.pub", p.container]);
    kev.push(["rft.date", String(p.year)]);
    if (p.volume) kev.push(["rft.volume", p.volume]);
    if (p.issue) kev.push(["rft.issue", p.issue]);
    if (p.pages) kev.push(["rft.pages", String(p.pages).replace("–", "-")]);
    for (const a of p.authors) kev.push(["rft.au", a]);
    if (p.doi) kev.push(["rft_id", `info:doi/${p.doi}`]);
    return kev.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&amp;");
  });

  return {
    dir: { input: "src", includes: "_includes", data: "_data", output: "_site" },
    pathPrefix: process.env.PATH_PREFIX || "/",
    templateFormats: ["njk", "md", "11ty.js"],
    htmlTemplateEngine: "njk",
    // Writing in src/posts/ is plain Markdown: braces in the text are never read as template code.
    markdownTemplateEngine: false,
  };
}
