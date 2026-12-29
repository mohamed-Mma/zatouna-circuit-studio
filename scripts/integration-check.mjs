// Wiring check: every engine module is used, and every panel is reachable from
// the main page. Catches the "built it but never mounted it" failure.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const read = (p) => readFileSync(p, "utf8");
const engineDir = "app/engine";
const engineFiles = readdirSync(engineDir).filter((f) => f.endsWith(".ts"));

const sources = [];
const walk = (dir) => {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === ".next" || entry === "out") continue;
    const full = join(dir, entry);
    try {
      if (readdirSync(full)) {
        if (!entry.startsWith(".")) walk(full);
        continue;
      }
    } catch {
      if (/\.(ts|tsx)$/.test(entry)) sources.push(full);
    }
  }
};
walk("app");
walk("tests");

const allSource = sources.map(read).join("\n");
const page = read("app/page.tsx");

let problems = 0;
const fail = (msg) => {
  problems++;
  console.log(`✗ ${msg}`);
};

for (const file of engineFiles) {
  const name = file.replace(/\.ts$/, "");
  if (name === "index") continue;
  const imported = new RegExp(`from "\\./${name}"|from "(\\.\\./|\\./)+engine/${name}"`).test(allSource);
  if (!imported) fail(`engine module never imported: ${file}`);
}

const panels = readdirSync("app/components", { recursive: true }).filter((f) => f.endsWith(".tsx"));
for (const panel of panels) {
  const path = `./components/${panel.replace(/\\/g, "/").replace(/\.tsx$/, "")}`;
  const referenced = page.includes(`from "${path}"`) || page.includes(`import("${path}")`);
  if (!referenced) fail(`panel not reachable from page.tsx: ${panel}`);
}

console.log(`\n${engineFiles.length} engine modules, ${panels.length} panels checked, ${problems} problem(s).`);
process.exit(problems === 0 ? 0 : 1);
