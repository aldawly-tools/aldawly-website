/* Stamps a content hash onto every local script and stylesheet reference in the site's HTML.
 *
 * Why: HTML is served with no-store, but .js and .css are served with max-age=3600, so a
 * returning visitor keeps an old script for up to an hour after a deploy. That is how a fixed
 * page still looks broken on a customer's phone. A hash in the query string changes the URL
 * whenever the file changes, so the browser fetches the new one immediately, and stays the
 * same when it has not changed, so nothing is fetched twice.
 *
 * Run from the repository root after changing any .js or .css:
 *   node scripts/version-assets.mjs
 * It only rewrites the ?v= part, leaves external URLs and /api/ paths alone, and skips
 * admin.html, which another task owns.
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname, relative } from "node:path";

const ROOT = process.cwd();
const SKIP_DIRS = new Set([".git", "node_modules", "backups", "app", "functions", "scripts"]);
const SKIP_FILES = new Set(["admin.html"]);

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    const info = statSync(full);
    if (info.isDirectory()) walk(full, out);
    else if (entry.endsWith(".html") && !SKIP_FILES.has(entry)) out.push(full);
  }
  return out;
}

function assetHash(file) {
  try {
    return createHash("sha1").update(readFileSync(file)).digest("hex").slice(0, 8);
  } catch (_) {
    return null;
  }
}

const REFERENCE = /(\s(?:src|href)=")([^"']+?\.(?:js|css))(?:\?[^"]*)?(")/g;
let touchedFiles = 0;
let touchedRefs = 0;
const missing = new Set();

for (const htmlFile of walk(ROOT)) {
  const original = readFileSync(htmlFile, "utf8");
  const next = original.replace(REFERENCE, (match, before, path, after) => {
    if (/^(?:[a-z]+:)?\/\//i.test(path) || path.startsWith("data:") || path.startsWith("/api/")) return match;
    const clean = path.split("#")[0];
    const absolute = clean.startsWith("/") ? join(ROOT, clean.slice(1)) : join(dirname(htmlFile), clean);
    const hash = assetHash(absolute);
    if (!hash) { missing.add(relative(ROOT, absolute)); return match; }
    touchedRefs++;
    return before + clean + "?v=" + hash + after;
  });
  if (next !== original) {
    writeFileSync(htmlFile, next);
    touchedFiles++;
    console.log("versioned " + relative(ROOT, htmlFile));
  }
}

console.log("\n" + touchedFiles + " html files, " + touchedRefs + " references stamped.");
if (missing.size) console.log("skipped (file not found): " + [...missing].join(", "));
