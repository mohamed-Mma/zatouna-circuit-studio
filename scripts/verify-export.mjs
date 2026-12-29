// Verifies that the static export is complete enough for GitHub Pages.
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const out = join(process.cwd(), "out");
const problems = [];
const check = (path, label) => {
  const full = join(out, path);
  if (!existsSync(full)) problems.push(`${label} missing: ${path}`);
  else if (statSync(full).isFile() && statSync(full).size === 0) problems.push(`${label} empty: ${path}`);
};

check("index.html", "app shell");
check("404.html", "404 page");
check("manifest.webmanifest", "PWA manifest");
check("sw.js", "service worker");
check("icon.svg", "icon");

if (existsSync(join(out, "index.html"))) {
  const html = readFileSync(join(out, "index.html"), "utf8");
  if (!html.includes("manifest.webmanifest")) problems.push("index.html does not link the manifest");
  if (!html.includes("_next/static")) problems.push("index.html does not reference built assets");
}

const serverOnly = ["api"].filter((dir) => existsSync(join(out, dir)));
if (serverOnly.length) problems.push(`server-only output present: ${serverOnly.join(", ")}`);

if (problems.length) {
  console.error("Static export verification failed:");
  for (const problem of problems) console.error(` - ${problem}`);
  process.exit(1);
}
console.log("Static export verified: shell, manifest, service worker and icon are present.");
