// Build-time settings. SITE_URL is set by the GitHub Actions workflow.
export default {
  // Origin only (scheme + host). Paths get the repository prefix from the | url filter.
  url: new URL(process.env.SITE_URL || "https://tanzilmultazam.github.io").origin,
  lang: "en",
  built: new Date().toISOString().slice(0, 10),
  nav: [
    { label: "Home", url: "/" },
    { label: "Publications", url: "/publications/" },
    { label: "Talks", url: "/talks/" },
    { label: "Experience", url: "/experience/" },
    { label: "Service", url: "/service/" },
  ],
};
