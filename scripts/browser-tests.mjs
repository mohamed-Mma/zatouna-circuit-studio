// Real browser checks against the static export, driven by the installed Chrome.
// Covers three things the static checks cannot: horizontal overflow at phone and
// tablet widths, console errors on load, and an axe-core accessibility run.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { join, extname } from "node:path";
import puppeteer from "puppeteer-core";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const axePath = require.resolve("axe-core/axe.min.js");
const root = "out";
const port = 8901;

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2",
  ".txt": "text/plain",
};

const server = createServer(async (req, res) => {
  try {
    const url = decodeURIComponent((req.url ?? "/").split("?")[0]);
    let path = join(root, url);
    try {
      if ((await stat(path)).isDirectory()) path = join(path, "index.html");
    } catch {
      if (!extname(path)) path = `${path}.html`;
    }
    const body = await readFile(path);
    res.writeHead(200, { "content-type": types[extname(path)] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404).end("not found");
  }
});

await new Promise((resolve) => server.listen(port, resolve));

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
  headless: true,
});

let problems = 0;
const fail = (msg) => {
  problems++;
  console.log(`✗ ${msg}`);
};

const viewports = [
  { name: "phone", width: 390, height: 844 },
  { name: "tablet", width: 820, height: 1180 },
  { name: "desktop", width: 1440, height: 900 },
];

for (const vp of viewports) {
  const page = await browser.newPage();
  const errors = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.setViewport({ width: vp.width, height: vp.height });
  await page.goto(`http://localhost:${port}/index.html`, { waitUntil: "networkidle2", timeout: 45000 });
  await new Promise((r) => setTimeout(r, 800));

  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    canvas: !!document.querySelector("[data-canvas]") || document.body.innerText.includes("CircuitStudio"),
  }));
  if (overflow.scrollWidth > overflow.innerWidth + 2) {
    fail(`${vp.name}: horizontal overflow ${overflow.scrollWidth} > ${overflow.innerWidth}`);
  }
  if (!overflow.canvas) fail(`${vp.name}: the app did not render`);
  if (errors.length) fail(`${vp.name}: console errors: ${errors.slice(0, 2).join(" | ")}`);
  else console.log(`✓ ${vp.name} ${vp.width}×${vp.height}: no overflow, no console errors`);

  if (vp.name === "desktop") {
    await page.addScriptTag({ path: axePath });
    const results = await page.evaluate(async () => {
      const axe = window.axe;
      return await axe.run(document, { runOnly: ["wcag2a", "wcag2aa"] });
    });
    const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    if (serious.length) {
      for (const v of serious.slice(0, 5)) fail(`axe: ${v.id} (${v.impact}) — ${v.nodes.length} node(s)`);
    } else {
      console.log(`✓ axe-core: ${results.violations.length} violation(s), none serious or critical`);
    }
  }

  await page.close();
}

await browser.close();
server.close();
console.log(`\n${problems} problem(s).`);
process.exit(problems === 0 ? 0 : 1);
