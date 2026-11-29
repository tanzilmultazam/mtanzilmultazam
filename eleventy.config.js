import yaml from "js-yaml";
import { HtmlBasePlugin } from "@11ty/eleventy";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ME = /^Multazam,/;

// "2023-03" -> "Mar 2023", 2016 -> "2016", null -> ""
function formatDate(value) {
  if (value === null || value === undefined || value === "") return "";
  const s = String(value);
  const m = s.match(/^(\d{4})(?:-(\d{2}))?/);
  if (!m) return s;
  return m[2] ? `${MONTHS[Number(m[2]) - 1]} ${m[1]}` : m[1];
}

function yearOf(value) {
  const m = String(value ?? "").match(/^(\d{4})/);
  return m ? Number(m[1]) : null;
}

export default function (eleventyConfig) {
  eleventyConfig.addDataExtension("yml,yaml", (contents) => yaml.load(contents));
  eleventyConfig.addPlugin(HtmlBasePlugin);
  eleventyConfig.addPassthroughCopy({ "src/assets": "assets" });

  eleventyConfig.addFilter("date", formatDate);
  eleventyConfig.addFilter("year", yearOf);

  // "Jun 2013 – present", "2014 – 2018", "2008"
  eleventyConfig.addFilter("period", (start, end, ongoingLabel = "present") => {
    const a = formatDate(start);
    const b = end === null || end === undefined ? ongoingLabel : formatDate(end);
    if (!a) return b === ongoingLabel ? "" : b;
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

  eleventyConfig.addFilter("authorPosition", (authors = []) => {
    const i = authors.findIndex((a) => ME.test(a));
    if (i === 0) return "first author";
    if (authors.length === 1) return "sole author";
    return i < 0 ? "" : `author ${i + 1} of ${authors.length}`;
  });

  eleventyConfig.addFilter("groupByYear", (items, key = "year") => {
    const groups = new Map();
    for (const it of items) {
      const y = yearOf(it[key]) ?? "Undated";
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
  eleventyConfig.addFilter("whereNot", (items, key, value) => items.filter((i) => i[key] !== value));
  eleventyConfig.addFilter("limit", (items, n) => items.slice(0, n));
  eleventyConfig.addFilter("count", (items, key, value) => items.filter((i) => i[key] === value).length);
  eleventyConfig.addFilter("sameAs", (profile) => [
    ...profile.identifiers.map((i) => i.url),
    ...profile.links.filter((l) => l.label === "LinkedIn").map((l) => l.url),
  ]);
  eleventyConfig.addFilter("json", (value) => JSON.stringify(value));

  eleventyConfig.addFilter("typeLabel", (t) => ({
    "journal-article": "Journal article",
    "conference-paper": "Conference paper",
    book: "Book",
    chapter: "Book chapter",
    preprint: "Preprint",
  }[t] ?? t));

  eleventyConfig.addFilter("activityLabel", (t) => ({
    keynote: "Keynote",
    "invited-talk": "Invited talk",
    presentation: "Presentation",
    workshop: "Workshop",
    lecture: "Guest lecture",
  }[t] ?? t));

  return {
    dir: { input: "src", includes: "_includes", data: "_data", output: "_site" },
    pathPrefix: process.env.PATH_PREFIX || "/",
    templateFormats: ["njk", "md"],
    htmlTemplateEngine: "njk",
  };
}
