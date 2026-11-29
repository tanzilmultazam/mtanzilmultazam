// Build-time settings. SITE_URL is set by the GitHub Actions workflow.
export default {
  // Origin only (scheme + host). Paths get the repository prefix from the | url filter.
  url: new URL(process.env.SITE_URL || "https://tanzilmultazam.github.io").origin,
  built: new Date().toISOString().slice(0, 10),
  // English is served at /, Indonesian at /id/.
  languages: ["en", "id"],
  nav: [
    { key: "home", url: "/" },
    { key: "publications", url: "/publications/" },
    { key: "talks", url: "/talks/" },
    { key: "experience", url: "/experience/" },
    { key: "service", url: "/service/" },
  ],
};
