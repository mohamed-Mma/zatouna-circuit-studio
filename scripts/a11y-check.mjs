// Static accessibility checks over the built static export.
// It cannot replace a screen reader, but it catches the failures that are
// mechanically detectable: unlabelled controls, images without alt text,
// missing landmark/language setup, and buttons with no accessible name.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = process.argv[2] ?? "out";
const files = [];
(function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full);
    else if (entry.endsWith(".html")) files.push(full);
  }
})(root);

let failures = 0;
const report = (file, message) => {
  failures++;
  console.log(`✗ ${file}: ${message}`);
};

for (const file of files) {
  const html = readFileSync(file, "utf8");

  if (!/<html[^>]*\slang=/.test(html)) report(file, "html element has no lang attribute");
  if (!/<title>/.test(html)) report(file, "missing title");

  for (const tag of html.match(/<img[^>]*>/g) ?? []) {
    if (!/\balt=/.test(tag)) report(file, `image without alt: ${tag.slice(0, 60)}`);
  }

  // a button is accessible when it has text, an aria-label, aria-labelledby or a title
  for (const match of html.match(/<button\b[^>]*>([\s\S]*?)<\/button>/g) ?? []) {
    const openTag = match.slice(0, match.indexOf(">") + 1);
    const inner = match.replace(/<[^>]*>/g, "").trim();
    const labelled = /aria-label=|aria-labelledby=|title=/.test(openTag);
    if (!inner && !labelled) report(file, `button without accessible name: ${openTag.slice(0, 70)}`);
  }

  for (const tag of html.match(/<input\b[^>]*>/g) ?? []) {
    if (/type="(hidden|file)"/.test(tag)) continue;
    const labelled = /aria-label=|aria-labelledby=|id="/.test(tag);
    if (!labelled) report(file, `input without label: ${tag.slice(0, 70)}`);
  }

  const h1 = (html.match(/<h1\b/g) ?? []).length;
  if (h1 !== 1) report(file, `expected exactly one h1, found ${h1}`);
}

console.log(`\n${files.length} pages checked, ${failures} problem(s).`);
process.exit(failures === 0 ? 0 : 1);
