// Turns publications.yml into BibTeX, RIS, CSL-JSON and CSV.
// Zotero, Mendeley and EndNote import BibTeX, RIS and CSL-JSON directly.
// CSV is for spreadsheets (SINTA, BKD); Zotero cannot import CSV.

const plainPages = (p) => String(p ?? "").replace(/–/g, "-");

// "Multazam, M. T." -> { family: "Multazam", given: "M. T." }; "Irwansyah" -> { literal }
export function splitName(name) {
  const i = name.indexOf(",");
  if (i < 0) return { literal: name.trim() };
  return { family: name.slice(0, i).trim(), given: name.slice(i + 1).trim() };
}

function cslType(t) {
  return { "journal-article": "article-journal", "conference-paper": "paper-conference", book: "book", chapter: "chapter", preprint: "article" }[t] ?? "article";
}

const translationNote = (p) => (p.title_en ? `English title: ${p.title_en}` : "");

// ---------- CSL-JSON ----------
export function toCsl(pubs) {
  return pubs.map((p) => {
    const item = {
      id: p.id,
      type: cslType(p.type),
      title: p.title,
      [p.edited ? "editor" : "author"]: p.authors.map(splitName),
      issued: { "date-parts": [[p.year]] },
    };
    if (p.type === "book") item.publisher = p.container;
    else if (p.container) item["container-title"] = p.container;
    if (p.volume) item.volume = String(p.volume);
    if (p.issue) item.issue = String(p.issue);
    if (p.pages) item.page = plainPages(p.pages);
    if (p.doi) { item.DOI = p.doi; item.URL = `https://doi.org/${p.doi}`; }
    else if (p.url) item.URL = p.url;
    if (p.isbn) item.ISBN = [].concat(p.isbn).join(" ");
    if (p.title_en) item.note = translationNote(p);
    if (p.status && p.status !== "published") item.status = p.status;
    return item;
  });
}

// ---------- BibTeX ----------
const BIB_ESCAPE = { "\\": "\\textbackslash{}", "&": "\\&", "%": "\\%", "$": "\\$", "#": "\\#", "_": "\\_", "{": "\\{", "}": "\\}", "~": "\\textasciitilde{}", "^": "\\textasciicircum{}" };
const bibEscape = (s) => String(s).replace(/[\\&%$#_{}~^]/g, (c) => BIB_ESCAPE[c]);

function bibKey(p, used) {
  const fam = splitName(p.authors[0]);
  const base = (fam.family ?? fam.literal).normalize("NFD").replace(/[^A-Za-z]/g, "");
  const word = (p.title.normalize("NFD").match(/[A-Za-z]{4,}/) ?? ["Work"])[0];
  let key = `${base}${p.year}${word[0].toUpperCase()}${word.slice(1).toLowerCase()}`;
  let n = 1;
  while (used.has(key)) key = `${key.replace(/[a-z]$/, "")}${String.fromCharCode(97 + n++)}`;
  used.add(key);
  return key;
}

export function toBibtex(pubs) {
  const used = new Set();
  return pubs.map((p) => {
    const type = { "journal-article": "article", "conference-paper": "inproceedings", book: "book", chapter: "incollection", preprint: "misc" }[p.type] ?? "misc";
    const f = [];
    const add = (k, v) => { if (v !== undefined && v !== null && v !== "") f.push(`  ${k} = {${v}}`); };
    add(p.edited ? "editor" : "author", p.authors.map((a) => (a.includes(",") ? bibEscape(a) : `{${bibEscape(a)}}`)).join(" and "));
    add("title", `{${bibEscape(p.title)}}`); // double braces keep the original capitalisation
    if (type === "article") add("journal", bibEscape(p.container));
    else if (type === "inproceedings") add("booktitle", bibEscape(p.container));
    else if (type === "book") add("publisher", bibEscape(p.container));
    add("year", p.year);
    add("volume", p.volume);
    add("number", p.issue);
    add("pages", p.pages ? String(p.pages).replace(/–/g, "--") : "");
    add("doi", p.doi);
    add("isbn", p.isbn ? [].concat(p.isbn).join(", ") : "");
    add("url", p.doi ? `https://doi.org/${p.doi}` : p.url);
    add("note", p.title_en ? bibEscape(translationNote(p)) : "");
    if (p.status && p.status !== "published") add("pubstate", p.status);
    return `@${type}{${bibKey(p, used)},\n${f.join(",\n")}\n}`;
  }).join("\n\n") + "\n";
}

// ---------- RIS ----------
export function toRis(pubs) {
  return pubs.map((p) => {
    const ty = { "journal-article": "JOUR", "conference-paper": "CPAPER", book: "BOOK", chapter: "CHAP", preprint: "UNPB" }[p.type] ?? "GEN";
    const lines = [`TY  - ${ty}`];
    for (const a of p.authors) lines.push(`${p.edited ? "ED" : "AU"}  - ${a}`);
    lines.push(`TI  - ${p.title}`);
    if (p.type === "book") { if (p.container) lines.push(`PB  - ${p.container}`); }
    else if (p.container) lines.push(`T2  - ${p.container}`);
    lines.push(`PY  - ${p.year}`);
    if (p.volume) lines.push(`VL  - ${p.volume}`);
    if (p.issue) lines.push(`IS  - ${p.issue}`);
    if (p.pages) {
      const [sp, ep] = plainPages(p.pages).split("-");
      lines.push(`SP  - ${sp}`);
      if (ep) lines.push(`EP  - ${ep}`);
    }
    if (p.doi) { lines.push(`DO  - ${p.doi}`); lines.push(`UR  - https://doi.org/${p.doi}`); }
    else if (p.url) lines.push(`UR  - ${p.url}`);
    for (const n of [].concat(p.isbn ?? [])) lines.push(`SN  - ${n}`);
    if (p.title_en) { lines.push(`TT  - ${p.title_en}`); lines.push(`N1  - ${translationNote(p)}`); }
    lines.push("ER  - ");
    return lines.join("\r\n");
  }).join("\r\n\r\n") + "\r\n";
}

// ---------- CSV ----------
// Column names follow Zotero's own CSV export, so the file reads like one.
const csvCell = (v) => {
  const s = v === undefined || v === null ? "" : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCsv(pubs) {
  const head = ["Key", "Item Type", "Publication Year", "Author", "Title", "Title (English)", "Publication Title", "Publisher", "Volume", "Issue", "Pages", "DOI", "Url", "Status", "Area", "Sources"];
  const zType = { "journal-article": "journalArticle", "conference-paper": "conferencePaper", book: "book", chapter: "bookSection", preprint: "preprint" };
  const rows = pubs.map((p) => [
    p.id, zType[p.type] ?? p.type, p.year, p.authors.join("; ") + (p.edited ? " (eds.)" : ""), p.title, p.title_en ?? "",
    p.type === "book" ? "" : p.container, p.type === "book" ? p.container : "",
    p.volume, p.issue, plainPages(p.pages), p.doi, p.doi ? `https://doi.org/${p.doi}` : (p.url ?? ""),
    p.status, (p.topics ?? ["interdisciplinary"]).join("; "), (p.sources ?? []).join("; "),
  ]);
  // A byte-order mark lets Excel open the file as UTF-8.
  return "﻿" + [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
