/**
 * Step 1 of the source-loading pipeline.
 *
 * Reads `output/all_books.json` (produced by `node generate_refs.js --list`)
 * and writes `output/books_selection.json` — a flat list with an `include`
 * boolean on each book. The user manually flips entries to `true` for the
 * books they want loaded into the toshba DB; `upload_sources.js` then reads
 * this file and POSTs the selected books.
 *
 * Re-running is safe: existing `include` choices are preserved (matched by
 * `path`), and books that have appeared/disappeared in `all_books.json`
 * since the last run are added/removed accordingly.
 *
 * Usage:
 *   node select_books.js
 */

const fs = require("fs");
const path = require("path");

const OUT_DIR = path.join(__dirname, "output");
const ALL_BOOKS = path.join(OUT_DIR, "all_books.json");
const SELECTION = path.join(OUT_DIR, "books_selection.json");

function main() {
  if (!fs.existsSync(ALL_BOOKS)) {
    console.error(`Missing ${ALL_BOOKS}`);
    console.error(`Run \`node generate_refs.js --list\` first to produce it.`);
    process.exit(1);
  }

  const books = JSON.parse(fs.readFileSync(ALL_BOOKS, "utf-8"));

  // Preserve previous `include` choices, keyed by `path`.
  const prior = new Map();
  if (fs.existsSync(SELECTION)) {
    const prev = JSON.parse(fs.readFileSync(SELECTION, "utf-8"));
    for (const entry of prev) prior.set(entry.path, !!entry.include);
  }

  const selection = books.map((b) => ({
    name: b.name,
    heTitle: b.heTitle || "",
    categories: b.categories || [],
    path: b.path,
    include: prior.get(b.path) ?? false,
  }));

  if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR);
  fs.writeFileSync(SELECTION, JSON.stringify(selection, null, 2), "utf-8");

  const includedCount = selection.filter((e) => e.include).length;
  const carriedOver = [...prior.entries()].filter(([, v]) => v).length;

  console.log(`Wrote ${selection.length} entries to ${SELECTION}`);
  console.log(`  ${includedCount} marked include=true (${carriedOver} carried over from previous run)`);
  console.log(`Edit the file and flip \`include\` to true for books you want uploaded.`);
}

main();
