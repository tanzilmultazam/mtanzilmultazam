import { toRis } from "../../lib/exports.js";

export const data = { permalink: "/publications.ris", eleventyExcludeFromCollections: true };

export function render(data) {
  return toRis(data.publications);
}
