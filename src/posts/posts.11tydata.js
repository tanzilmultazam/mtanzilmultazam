// Settings shared by every piece of writing in src/posts/.
// One Markdown file per piece. A piece is written in one language (lang: id or en).
// A piece published elsewhere (newspaper op-ed, organisation blog) needs only external_url and outlet;
// it is listed on the Writing page and links out, without a page of its own.
const prefix = (lang) => (lang === "id" ? "/id" : "");
const other = (lang) => (lang === "id" ? "en" : "id");

export default {
  tags: ["posts"],
  layout: "post.njk",
  eleventyComputed: {
    permalink: (d) => (d.external_url ? false : `${prefix(d.lang)}/writing/${d.page.fileSlug}/`),
    // The language switch goes to the translation when there is one, otherwise to the Writing list.
    altUrl: (d) => (d.translation ? `${prefix(other(d.lang))}/writing/${d.translation}/` : false),
    altIndex: () => "/writing/",
    description: (d) => d.summary,
  },
};
