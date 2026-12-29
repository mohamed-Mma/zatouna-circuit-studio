// Architecture checks that can be read off the tree:
//  - the engine is framework-free and pure (no React/Next, no DOM globals)
//  - parts are data, not branches (a catalog + a model registry)
//  - listeners, timers and object URLs are cleaned up
//  - no copy-pasted function bodies across files
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const read = (p) => readFileSync(p, "utf8");
const engineDir = "app/engine";
const engineFiles = readdirSync(engineDir).filter((f) => f.endsWith(".ts"));

// files allowed to touch browser storage or the network layer
// persistence and download helpers legitimately touch the browser
const STORAGE_ALLOWED = new Set(["customParts.ts", "pwa.ts", "projects.ts", "collab.ts", "gamification.ts", "learn.ts", "zip.ts"]);

let problems = 0;
const fail = (msg) => {
  problems++;
  console.log(`✗ ${msg}`);
};
const ok = (msg) => console.log(`✓ ${msg}`);

// 1. the engine knows nothing about React, Next or the DOM
let reactImports = 0;
let domUse = [];
for (const file of engineFiles) {
  const src = read(join(engineDir, file));
  if (/from "react"|from "next\/|require\("react"\)/.test(src)) {
    reactImports++;
    fail(`${file} imports React or Next`);
  }
  // strip comments first so prose about "the simulated window" does not count
  const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  if (!STORAGE_ALLOWED.has(file) && /\b(window|document|localStorage|sessionStorage)\b/.test(code)) {
    domUse.push(file);
  }
}
if (reactImports === 0) ok(`engine: ${engineFiles.length} modules, none import React or Next`);
if (domUse.length) fail(`engine touches browser globals outside the storage allowlist: ${domUse.join(", ")}`);
else ok("engine: no browser globals outside the storage allowlist");

// 2. parts are data in registries, not branches in code
const catalog = read("app/data/catalog.ts");
const models = read(join(engineDir, "models.ts"));
const catalogEntries = (catalog.match(/^  [a-z0-9_]+: \{/gm) ?? []).length;
const modelEntries = (models.match(/^  [a-z0-9_]+: \{/gm) ?? []).length;
if (catalogEntries < 50) fail(`catalog has only ${catalogEntries} entries`);
else ok(`catalog registry: ${catalogEntries} part definitions`);
if (modelEntries < 50) fail(`model registry has only ${modelEntries} entries`);
else ok(`model registry: ${modelEntries} simulation models`);

// 3. documented interfaces
const interfaces = engineFiles.reduce((n, f) => n + (read(join(engineDir, f)).match(/export interface /g) ?? []).length, 0);
if (interfaces < 30) fail(`only ${interfaces} exported interfaces`);
else ok(`${interfaces} exported interfaces across the engine`);

// 4. listener and timer hygiene in the UI layer
// every .tsx under app/, relative to app/
const uiFiles = readdirSync("app", { recursive: true }).filter((f) => f.endsWith(".tsx"));
let added = 0;
let removed = 0;
let intervals = 0;
let clears = 0;
for (const file of uiFiles) {
  const src = read(join("app", file));
  added += (src.match(/addEventListener\(/g) ?? []).length;
  removed += (src.match(/removeEventListener\(/g) ?? []).length;
  intervals += (src.match(/setInterval\(/g) ?? []).length;
  clears += (src.match(/clearInterval\(/g) ?? []).length;
}
if (removed < added) fail(`listeners added ${added} but removed ${removed}`);
else ok(`listeners: ${added} added, ${removed} removed`);
if (clears < intervals) fail(`intervals started ${intervals} but cleared ${clears}`);
else ok(`timers: ${intervals} intervals, ${clears} clears`);

// 5. object URLs are released
const allUi = uiFiles.map((f) => read(join("app", f))).join("\n");
const created = (allUi.match(/URL\.createObjectURL\(/g) ?? []).length;
const revoked = (allUi.match(/URL\.revokeObjectURL\(/g) ?? []).length;
if (created > 0 && revoked < created) fail(`object URLs created ${created}, revoked ${revoked}`);
else ok(`object URLs: ${created} created, ${revoked} revoked`);

// 6. no duplicated function bodies between files
const bodies = new Map();
for (const file of [...engineFiles.map((f) => join(engineDir, f)), ...uiFiles.map((f) => join("app", f))]) {
  const src = read(file);
  for (const match of src.matchAll(/function\s+\w+\s*\([^)]*\)[^{]*\{([\s\S]*?)\n\}/g)) {
    const body = match[1].replace(/\s+/g, " ").trim();
    if (body.length < 240) continue;
    const key = body.slice(0, 200);
    const prev = bodies.get(key);
    if (prev && prev !== file) fail(`duplicated function body between ${prev} and ${file}`);
    else bodies.set(key, file);
  }
}
if (problems === 0) ok("no duplicated function bodies over 240 characters");

console.log(`\n${problems} problem(s).`);
process.exit(problems === 0 ? 0 : 1);
