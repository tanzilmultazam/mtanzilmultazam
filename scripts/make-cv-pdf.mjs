// Prints the built /cv/ page to _site/cv.pdf with headless Chrome.
// Runs after Eleventy, so the PDF always matches the data on the website.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import puppeteer from "puppeteer-core";

const SITE = path.resolve("_site");
const PREFIX = (process.env.PATH_PREFIX || "/").replace(/\/?$/, "/");
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png" };

function findChrome() {
  const candidates = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"];
  return candidates.find((p) => p && fs.existsSync(p));
}

// Serve _site under the same path prefix GitHub Pages uses, so every link resolves.
const server = http.createServer((req, res) => {
  let url = decodeURIComponent(req.url.split("?")[0]);
  if (!url.startsWith(PREFIX)) { res.writeHead(404).end(); return; }
  let file = path.join(SITE, url.slice(PREFIX.length));
  if (!file.startsWith(SITE)) { res.writeHead(403).end(); return; }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
  if (!fs.existsSync(file)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});

const chrome = findChrome();
if (!chrome) {
  console.error("No Chrome found. Set CHROME_PATH to a Chrome or Chromium executable.");
  process.exit(1);
}

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();
const browser = await puppeteer.launch({ executablePath: chrome, args: ["--no-sandbox", "--font-render-hinting=none"] });
try {
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${port}${PREFIX}cv/`, { waitUntil: "networkidle0", timeout: 60000 });
  await page.evaluate(() => document.fonts.ready);
  const name = await page.$eval(".cv-head h1", (el) => el.textContent.trim());
  await page.pdf({
    path: path.join(SITE, "cv.pdf"),
    format: "A4",
    printBackground: true,
    preferCSSPageSize: true,
    displayHeaderFooter: true,
    headerTemplate: "<span></span>",
    footerTemplate: `<div style="width:100%;font:8px sans-serif;color:#566072;padding:0 16mm;display:flex;justify-content:space-between">
      <span>${name.replace(/</g, "&lt;")}: Curriculum vitae</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
  });
  const pages = (fs.readFileSync(path.join(SITE, "cv.pdf"), "latin1").match(/\/Type\s*\/Page[^s]/g) || []).length;
  console.log(`Wrote _site/cv.pdf (${pages} pages).`);
} finally {
  await browser.close();
  server.close();
}
