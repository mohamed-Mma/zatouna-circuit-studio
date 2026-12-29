// Budget check over the static export: total size, biggest chunk, and the
// scripts the first page loads. Run after `next build`.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = process.argv[2] ?? "out";
const LIMITS = { totalKb: 6000, chunkKb: 700, initialJsKb: 1600 };

const walk = (dir) => {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else out.push({ path: full, size: statSync(full).size });
  }
  return out;
};

const files = walk(root);
const totalKb = Math.round(files.reduce((n, f) => n + f.size, 0) / 1024);
const chunks = files.filter((f) => f.path.endsWith(".js"));
const biggest = chunks.reduce((a, b) => (b.size > a.size ? b : a), { path: "", size: 0 });

const html = readFileSync(join(root, "index.html"), "utf8");
const scripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]);
let initialKb = 0;
for (const src of scripts) {
  const rel = src.replace(/^\//, "").split("?")[0];
  const found = files.find((f) => f.path.endsWith(rel));
  if (found) initialKb += found.size / 1024;
}
initialKb = Math.round(initialKb);

console.log(`total export: ${totalKb} KB (limit ${LIMITS.totalKb})`);
console.log(`biggest js chunk: ${Math.round(biggest.size / 1024)} KB ${biggest.path} (limit ${LIMITS.chunkKb})`);
console.log(`initial js: ${initialKb} KB across ${scripts.length} scripts (limit ${LIMITS.initialJsKb})`);

const problems = [];
if (totalKb > LIMITS.totalKb) problems.push("total export over budget");
if (biggest.size / 1024 > LIMITS.chunkKb) problems.push("single chunk over budget");
if (initialKb > LIMITS.initialJsKb) problems.push("initial js over budget");
if (problems.length) {
  console.log(`\n✗ ${problems.join(", ")}`);
  process.exit(1);
}
console.log("\n✓ within budget");
