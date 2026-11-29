import { toBibtex } from "../../lib/exports.js";

export const data = { permalink: "/publications.bib", eleventyExcludeFromCollections: true };

export function render(data) {
  return toBibtex(data.publications);
}
