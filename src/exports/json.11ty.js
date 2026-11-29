import { toCsl } from "../../lib/exports.js";

export const data = { permalink: "/publications.json", eleventyExcludeFromCollections: true };

export function render(data) {
  return JSON.stringify(toCsl(data.publications), null, 2) + "\n";
}
