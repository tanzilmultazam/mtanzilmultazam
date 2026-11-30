// Resizes the profile iframe to its content. Use with:
// <iframe id="mtm-profile" src=".../embed/profil/" ...></iframe><script src=".../assets/js/embed.js" defer></script>
(() => {
  const origin = new URL(document.currentScript.src).origin;
  addEventListener("message", (e) => {
    if (e.origin !== origin || !e.data || e.data.type !== "mtm-profile-height") return;
    document.querySelectorAll('iframe[data-mtm-profile], iframe#mtm-profile').forEach((f) => {
      if (f.contentWindow === e.source) f.style.height = Math.ceil(e.data.height) + "px";
    });
  });
})();
