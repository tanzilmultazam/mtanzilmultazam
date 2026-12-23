// Build-time settings. SITE_URL is set by the GitHub Actions workflow.
export default {
  // Origin only (scheme + host). Paths get the repository prefix from the | url filter.
  url: new URL(process.env.SITE_URL || "https://tanzilmultazam.github.io").origin,
  built: new Date().toISOString().slice(0, 10),
  // Changes on every build so browsers fetch fresh CSS instead of a cached copy.
  version: (process.env.GITHUB_SHA || Date.now().toString(36)).slice(0, 8),
  // English is served at /, Indonesian at /id/.
  languages: ["en", "id"],
  nav: [
    { key: "home", url: "/" },
    { key: "publications", url: "/publications/" },
    { key: "books", url: "/books/" },
    // Shown only once there is at least one piece of writing in src/posts/.
    { key: "writing", url: "/writing/", needs: "posts" },
    { key: "talks", url: "/talks/" },
    { key: "experience", url: "/experience/" },
    { key: "service", url: "/service/" },
    { key: "photos", url: "/photos/" },
  ],
};
