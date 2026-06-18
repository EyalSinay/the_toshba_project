/**
 * Generate structured Jewish text reference arrays using the Sefaria API.
 *
 * Usage:
 *   node generate_refs.js --list                      # list all available books
 *   node generate_refs.js "Halakhah/Mishneh_Torah"    # entire category
 *   node generate_refs.js "Mishneh_Torah,_Repentance" # single book
 *
 * Output: JSON array of { name, path } entries written to ./output/<slug>.json
 */

const https = require("https");
const fs = require("fs");
const path = require("path");

const BASE = "https://www.sefaria.org";

// ── HTTP helper ──────────────────────────────────────────────────────────────

function fetch(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { "User-Agent": "sefaria-ref-gen/1.0" } }, (res) => {
      if (res.statusCode === 301 || res.statusCode === 302) {
        return fetch(res.headers.location).then(resolve, reject);
      }
      let body = "";
      res.on("data", (c) => (body += c));
      res.on("end", () => {
        try { resolve(JSON.parse(body)); }
        catch { reject(new Error(`Bad JSON from ${url}: ${body.slice(0, 200)}`)); }
      });
      res.on("error", reject);
    }).on("error", reject);
  });
}

// ── List all books ───────────────────────────────────────────────────────────

function collectBooks(node, categoryPath) {
  const books = [];
  if (!node.contents) {
    // Leaf node — this is a book
    const title = node.title;
    if (!title) return books;
    const slug = title.replace(/ /g, "_");
    books.push({
      name: title,
      heTitle: node.heTitle || "",
      categories: categoryPath,
      path: slug,
    });
    return books;
  }
  // Category node — recurse into contents
  const cat = node.category
    ? [...categoryPath, node.category]
    : categoryPath;
  for (const child of node.contents) {
    books.push(...collectBooks(child, cat));
  }
  return books;
}

async function generateBookList() {
  console.log("Fetching full Sefaria index …");
  const index = await fetch(`${BASE}/api/index/`);

  const books = [];
  for (const topLevel of index) {
    books.push(...collectBooks(topLevel, []));
  }
  console.log(`Found ${books.length} book(s).`);

  const outDir = path.join(__dirname, "output");
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);

  const outFile = path.join(outDir, "all_books.json");
  fs.writeFileSync(outFile, JSON.stringify(books, null, 2), "utf-8");
  console.log(`Written to ${outFile}`);
}

// ── Hebrew numerals ──────────────────────────────────────────────────────────

const HE_ONES = ["", "א", "ב", "ג", "ד", "ה", "ו", "ז", "ח", "ט"];
const HE_TENS = ["", "י", "כ", "ל", "מ", "נ", "ס", "ע", "פ", "צ"];
const HE_HUNDREDS = ["", "ק", "ר", "ש", "ת"];

function toGematria(n) {
  if (n <= 0) return String(n);
  // Special cases for 15 and 16 (avoid spelling God's name)
  if (n === 15) return "ט״ו";
  if (n === 16) return "ט״ז";

  let result = "";
  if (n >= 100) { result += HE_HUNDREDS[Math.floor(n / 100)]; n %= 100; }
  if (n >= 10)  { result += HE_TENS[Math.floor(n / 10)];      n %= 10;  }
  if (n >= 1)   { result += HE_ONES[n]; }

  // Add geresh (׳) for single letter, gershayim (״) before last letter for multi
  if (result.length === 1) {
    result += "׳";
  } else {
    result = result.slice(0, -1) + "״" + result.slice(-1);
  }
  return result;
}

// ── Build refs from shape data ───────────────────────────────────────────────

function buildRefs(shapeItems) {
  const entries = [];

  for (const item of shapeItems) {
    const title = item.title || item.book;
    const heTitle = item.heTitle || item.heBook || title;
    const chapters = item.chapters;

    if (!chapters || !Array.isArray(chapters)) {
      console.warn(`  ⚠ Skipping "${title}" — no chapter data`);
      continue;
    }

    const slug = title.replace(/ /g, "_");

    for (let ch = 0; ch < chapters.length; ch++) {
      const segCount = chapters[ch];
      for (let seg = 1; seg <= segCount; seg++) {
        const chNum = ch + 1;

        // Hebrew name: "משנה תורה, הלכות תשובה א׳:א׳"
        const name = `${heTitle} ${toGematria(chNum)}:${toGematria(seg)}`;

        // Sefaria API URL — Hebrew text only (v3 + version=hebrew)
        const refPath = `https://www.sefaria.org/api/v3/texts/${slug}.${chNum}.${seg}?version=hebrew`;

        entries.push({ name, path: refPath });
      }
    }
  }

  return entries;
}

// ── Test a path against Sefaria ──────────────────────────────────────────────

function testPath(refPath) {
  const baseUrl = "https://www.sefaria.org/api/texts";
  const url = `${baseUrl}${refPath}`;
  return new Promise((resolve) => {
    https.get(url, { headers: { "User-Agent": "sefaria-ref-gen/1.0" } }, (res) => {
      let body = "";
      res.on("data", (c) => (body += c));
      res.on("end", () => {
        if (res.statusCode !== 200) {
          resolve({ ok: false, status: res.statusCode, url });
          return;
        }
        try {
          const data = JSON.parse(body);
          if (data.error) {
            resolve({ ok: false, error: data.error, url });
          } else {
            resolve({ ok: true, ref: data.ref, url });
          }
        } catch {
          resolve({ ok: false, error: "Invalid JSON", url });
        }
      });
      res.on("error", () => resolve({ ok: false, error: "Network error", url }));
    }).on("error", () => resolve({ ok: false, error: "Network error", url }));
  });
}

// ── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  const input = process.argv[2];
  if (!input) {
    console.error("Usage: node generate_refs.js <category_path | book_title>");
    console.error("       node generate_refs.js --list");
    console.error('  e.g. node generate_refs.js "Halakhah/Mishneh_Torah"');
    console.error('       node generate_refs.js "Mishneh_Torah,_Repentance"');
    process.exit(1);
  }

  if (input === "--list") return generateBookList();

  if (input === "--test") {
    const testRef = process.argv[3] || "/Genesis.1.1";
    const result = await testPath(testRef);
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  const url = `${BASE}/api/shape/${input}`;
  console.log(`Fetching shape data from ${url} …`);
  const shape = await fetch(url);

  const items = Array.isArray(shape) ? shape : [shape];
  console.log(`Found ${items.length} book(s). Generating references …`);

  const refs = buildRefs(items);
  console.log(`Generated ${refs.length} reference(s).`);

  // Write output
  const outDir = path.join(__dirname, "output");
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);

  const slug = input.replace(/\//g, "_").replace(/[^a-zA-Z0-9_,.-]/g, "");
  const outFile = path.join(outDir, `${slug}.json`);
  fs.writeFileSync(outFile, JSON.stringify(refs, null, 2), "utf-8");
  console.log(`Written to ${outFile}`);
}

main().catch((err) => { console.error(err); process.exit(1); });
