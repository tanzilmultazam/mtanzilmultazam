import { toCsv } from "../../lib/exports.js";

export const data = { permalink: "/publications.csv", eleventyExcludeFromCollections: true };

export function render(data) {
  return toCsv(data.publications);
}
