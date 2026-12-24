/**
 * Step 2 of the source-loading pipeline.
 *
 * Reads `output/books_selection.json` (produced by `select_books.js` and
 * edited by hand to flip `include: true` on chosen books), fetches the
 * shape of each selected book from Sefaria, builds Source rows with stable
 * deterministic ids (`sefaria:<path>`), and POSTs them in batches to the
 * toshba `POST /api/sources` endpoint.
 *
 * Each row carries TWO indexes:
 *   bookIndex   — position of the book in books_selection.json (identical
 *                 across every row of the same book). A book that is later
 *                 flipped from include:false to true keeps its file
 *                 position as its bookIndex, slotting into the natural gap.
 *   sourceIndex — 0-based position of the row within its book, monotonic
 *                 in reading order. Sources are ordered first by bookIndex
 *                 and within a book by sourceIndex.
 *
 * Configuration is read from environment variables. A local `.env` file in
 * this directory is also loaded automatically (no dotenv dependency — tiny
 * inline parser).
 *
 *   TOSHBA_HOST            e.g. http://localhost:3000  (no trailing slash)
 *   SOURCES_ADMIN_SECRET   bearer token matching the toshba env var
 *
 * Usage:
 *   node upload_sources.js               # uploads
 *   node upload_sources.js --dry-run     # builds rows but does not POST
 */

const https = require("https");
const http = require("http");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

const SEFARIA = "https://www.sefaria.org";
const SELECTION = path.join(__dirname, "output", "books_selection.json");
const BATCH_SIZE = 500;

// ── tiny .env loader ─────────────────────────────────────────────────────────

function loadDotEnv() {
  const envPath = path.join(__dirname, ".env");
  if (!fs.existsSync(envPath)) return;
  const text = fs.readFileSync(envPath, "utf-8");
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

// ── Sefaria fetch (HTTPS GET → JSON) ─────────────────────────────────────────

function fetchSefaria(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { "User-Agent": "toshba-source-loader/1.0" } }, (res) => {
      if (res.statusCode === 301 || res.statusCode === 302) {
        return fetchSefaria(res.headers.location).then(resolve, reject);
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

// ── Hebrew gematria (mirrors generate_refs.js) ───────────────────────────────

const HE_ONES = ["", "א", "ב", "ג", "ד", "ה", "ו", "ז", "ח", "ט"];
const HE_TENS = ["", "י", "כ", "ל", "מ", "נ", "ס", "ע", "פ", "צ"];
const HE_HUNDREDS = ["", "ק", "ר", "ש", "ת"];

function toGematria(n) {
  if (n <= 0) return String(n);
  if (n === 15) return "ט״ו";
  if (n === 16) return "ט״ז";
  let result = "";
  if (n >= 100) { result += HE_HUNDREDS[Math.floor(n / 100)]; n %= 100; }
  if (n >= 10)  { result += HE_TENS[Math.floor(n / 10)];      n %= 10;  }
  if (n >= 1)   { result += HE_ONES[n]; }
  if (result.length === 1) return result + "׳";
  return result.slice(0, -1) + "״" + result.slice(-1);
}

// ── Address-type helpers ─────────────────────────────────────────────────────
// Sefaria's shape `chapters` shape depends on the book's
// `schema.addressTypes` + `schema.depth` (from /api/v2/index/<path>):
//
//   depth=1 (['Integer'])            Mishneh Torah lists (Positive/Negative
//                                    Mitzvot, …), Sifra leaves.
//                                    chapters is a single number = item count.
//
//   depth=2, ['Integer','Integer']   Tanakh, Mishnah, Tosefta, most commentaries.
//                                    chapters[i] = segment count of chapter i+1.
//
//   depth=2, ['Talmud','Integer']    Talmud Bavli. chapters is amud-indexed:
//                                    idx 0,1 = 1a,1b (always 0 — daf 1 is
//                                    unprinted), idx 2 = 2a, idx 3 = 2b. So
//                                    daf = floor(idx/2)+1, amud = idx even
//                                    ? 'a' : 'b'. Refs must use daf-letter
//                                    form ("Berakhot.2a"); integer form
//                                    ("Berakhot.3") gets misresolved to
//                                    Mishnah Berakhot 3.
//
//   depth=3 (e.g. ['Perek','Halakhah','Integer'])
//                                    Yerushalmi, commentaries on Mishneh Torah.
//                                    chapters is nested: chapters[p][h] = segs.
//
// In addition, complex texts (Sifra, Mekhilta) have schema.nodeType ===
// 'SchemaNode' at the root with a `nodes` array of children — each leaf
// JaggedArrayNode is its own mini-book with a compound title like
// "Sifra, Vayikra Dibbura DeNedavah, Chapter 1". Handled in main() via
// collectLeaves().

// Convert amud-indexed position to daf+amud (Bavli).
function amudIndexToDaf(idx) {
  return { daf: Math.floor(idx / 2) + 1, amud: idx % 2 === 0 ? "a" : "b" };
}

// Walk a SchemaNode tree and collect all JaggedArrayNode leaves with their
// compound title paths joined by ", " (e.g. "Sifra, Vayikra Dibbura
// DeNedavah, Chapter 1"). Mirrors Sefaria's compound-ref convention.
function collectLeaves(node, enParts, heParts, out) {
  if (!node) return;
  if (node.nodeType === "JaggedArrayNode") {
    out.push({
      enTitle: enParts.join(", "),
      heTitle: heParts.join(", "),
      depth: node.depth,
      addressTypes: node.addressTypes,
    });
  } else if (node.nodeType === "SchemaNode" && Array.isArray(node.nodes)) {
    for (const child of node.nodes) {
      // A "default" child (e.g. the simanim of "Tur, Orach Chayim", next to
      // its "Introduction") has no title of its own: Sefaria addresses it by
      // the parent's ref, so its title adds no part.
      if (child.default) {
        collectLeaves(child, enParts, heParts, out);
        continue;
      }
      collectLeaves(
        child,
        [...enParts, child.title],
        [...heParts, child.heTitle || child.title],
        out,
      );
    }
  }
  // Other nodeTypes (ArrayMapNode, DictionaryNode, …) are intentionally
  // ignored — they're not iterable as plain refs.
}

// ── Build Source rows for one shape entry ────────────────────────────────────

// Build Source rows for one shape entry. `bookIndex` is the same for every
// row this call emits; `startSourceIndex` is the 0-based position of the
// first emitted row within the parent book (>0 only for complex SchemaNode
// books where buildSourcesForBook is called once per leaf).
function buildSourcesForBook(shapeItem, bookIndex, startSourceIndex, schema) {
  const title = shapeItem.title || shapeItem.book;
  const heTitle = shapeItem.heTitle || shapeItem.heBook || title;
  const chapters = shapeItem.chapters;
  if (chapters == null) {
    console.warn(`  ⚠ Skipping "${title}" — no chapter data`);
    return [];
  }
  const slug = (title || "").replace(/ /g, "_");
  const depth = schema?.depth ?? 2;
  const addressTypes = schema?.addressTypes ?? ["Integer", "Integer"];
  const firstAddr = addressTypes[0];

  const rows = [];
  function push(row) {
    rows.push({
      ...row,
      bookIndex,
      sourceIndex: startSourceIndex + rows.length,
    });
  }

  if (depth === 1) {
    // Flat list. Shape returns `chapters` as a single number (e.g. 248 for
    // Mishneh Torah Positive Mitzvot).
    const count = typeof chapters === "number"
      ? chapters
      : Array.isArray(chapters) ? Number(chapters[0]) || 0 : 0;
    for (let i = 1; i <= count; i++) {
      const refPath = `${slug}.${i}`;
      push({
        id: `sefaria:${refPath}`,
        book: heTitle,
        label: `${heTitle} ${toGematria(i)}`,
        path: refPath,
      });
    }
  } else if (!Array.isArray(chapters)) {
    console.warn(`  ⚠ Skipping "${title}" — chapters is ${typeof chapters} but depth=${depth} expected an array`);
  } else if (depth === 2 && firstAddr === "Talmud") {
    // Bavli: chapters is amud-indexed. One Source per AMUD (not per line)
    // — Bavli is naturally browsed by daf/amud, not by line number, and
    // Sefaria accepts "Berakhot.2a" without a segment as a valid ref
    // pointing to the whole amud.
    // Sefaria's heTitle for a Bavli tractate is just the tractate name
    // ("ברכות"); prepend "תלמוד בבלי " so labels match the style of
    // "משנה ברכות …" / "תלמוד ירושלמי ברכות …".
    const heDisplay = `תלמוד בבלי ${heTitle}`;
    for (let idx = 0; idx < chapters.length; idx++) {
      const segCount = chapters[idx];
      if (!segCount) continue; // skip empty amudim (e.g. 1a, 1b)
      const { daf, amud } = amudIndexToDaf(idx);
      const refPath = `${slug}.${daf}${amud}`;
      push({
        id: `sefaria:${refPath}`,
        book: heDisplay,
        label: `${heDisplay} ${toGematria(daf)}:${amud === "a" ? "א׳" : "ב׳"}`,
        path: refPath,
      });
    }
  } else if (depth === 3) {
    // Yerushalmi and similar 3-level books (commentaries on Mishneh Torah,
    // Bartenura on Mishnah, etc.). One Source per second-level unit
    // (halakhah / mishnah-segment-of-commentary) — the innermost level
    // ("Integer") is internal segmentation rarely referenced externally.
    // Sefaria accepts e.g. "Jerusalem_Talmud_Peah.1.2" as a valid ref to
    // the whole halakhah; heRef = "תלמוד ירושלמי פאה א׳:ב׳".
    for (let p = 0; p < chapters.length; p++) {
      const sub = chapters[p];
      if (!Array.isArray(sub)) {
        console.warn(`  ⚠ "${title}" depth=3 but chapters[${p}] is not an array — skipping`);
        continue;
      }
      for (let h = 0; h < sub.length; h++) {
        if (!sub[h]) continue; // empty halakhah — no segments
        const refPath = `${slug}.${p + 1}.${h + 1}`;
        push({
          id: `sefaria:${refPath}`,
          book: heTitle,
          label: `${heTitle} ${toGematria(p + 1)}:${toGematria(h + 1)}`,
          path: refPath,
        });
      }
    }
  } else if (depth === 2) {
    // Default depth-2 integer addressing (Tanakh, Mishnah, Tosefta, commentaries).
    for (let ch = 0; ch < chapters.length; ch++) {
      const segCount = chapters[ch];
      if (!segCount) continue;
      for (let seg = 1; seg <= segCount; seg++) {
        const chNum = ch + 1;
        const refPath = `${slug}.${chNum}.${seg}`;
        push({
          id: `sefaria:${refPath}`,
          book: heTitle,
          label: `${heTitle} ${toGematria(chNum)}:${toGematria(seg)}`,
          path: refPath,
        });
      }
    }
  } else {
    console.warn(
      `  ⚠ Skipping "${title}" — unsupported schema (depth=${depth}, addressTypes=${JSON.stringify(addressTypes)})`,
    );
  }

  return rows;
}

// ── POST to toshba ───────────────────────────────────────────────────────────

function postBatch(host, token, sources) {
  return new Promise((resolve, reject) => {
    const url = new URL("/api/sources", host);
    const payload = JSON.stringify({ sources });
    const lib = url.protocol === "https:" ? https : http;
    const req = lib.request(
      {
        method: "POST",
        hostname: url.hostname,
        port: url.port || (url.protocol === "https:" ? 443 : 80),
        path: url.pathname,
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(payload),
          "Authorization": `Bearer ${token}`,
          "User-Agent": "toshba-source-loader/1.0",
        },
      },
      (res) => {
        let body = "";
        res.on("data", (c) => (body += c));
        res.on("end", () => {
          let parsed;
          try { parsed = JSON.parse(body); } catch { parsed = body; }
          resolve({ status: res.statusCode, body: parsed });
        });
      },
    );
    req.on("error", reject);
    req.write(payload);
    req.end();
  });
}

function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

// ── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  loadDotEnv();

  const dryRun = process.argv.includes("--dry-run");
  const host = process.env.TOSHBA_HOST;
  const secret = process.env.SOURCES_ADMIN_SECRET;

  if (!dryRun) {
    if (!host) {
      console.error("Missing TOSHBA_HOST (e.g. http://localhost:3000) in env / .env");
      process.exit(1);
    }
    if (!secret) {
      console.error("Missing SOURCES_ADMIN_SECRET in env / .env");
      process.exit(1);
    }
  }

  if (!fs.existsSync(SELECTION)) {
    console.error(`Missing ${SELECTION}`);
    console.error(`Run \`node select_books.js\` first.`);
    process.exit(1);
  }

  const selection = JSON.parse(fs.readFileSync(SELECTION, "utf-8"));
  const includedCount = selection.filter((e) => e.include).length;
  if (includedCount === 0) {
    console.log("No books marked include=true. Nothing to upload.");
    return;
  }

  console.log(`Selected ${includedCount} of ${selection.length} entries.`);
  if (dryRun) console.log("(dry-run — no HTTP calls to toshba will be made)");

  // Index scheme:
  //   bookIndex   = file position in books_selection.json (across ALL
  //                 entries, including include:false). A book later
  //                 flipped from include:false → true keeps its position
  //                 as its bookIndex.
  //   sourceIndex = 0-based counter within the book (per call to
  //                 buildSourcesForBook for simple books; cumulative
  //                 across leaves for complex SchemaNode books).
  // Sort order is (bookIndex, sourceIndex). No STRIDE math — the two
  // columns are independent, so different books never collide.

  const allRows = [];
  for (const [position, book] of selection.entries()) {
    if (!book.include) continue;
    let index;
    try {
      // Index gives us schema.nodeType + depth + addressTypes — tells us
      // whether this is a simple book or a complex one with sub-nodes.
      index = await fetchSefaria(`${SEFARIA}/api/v2/index/${book.path}`);
    } catch (err) {
      console.error(`  ✗ [${position}] ${book.path}: failed index — ${err.message}`);
      continue;
    }

    let bookOffset = 0;

    if (index?.schema?.nodeType === "SchemaNode") {
      // Complex text (Sifra, Mekhilta, …). Walk the schema to find leaves,
      // then fetch each leaf's shape and treat it like its own book.
      const leaves = [];
      collectLeaves(index.schema, [index.title], [index.heTitle], leaves);
      if (leaves.length === 0) {
        console.warn(`  ⚠ [${position}] ${book.path}: SchemaNode with no JaggedArrayNode leaves — skipping`);
        continue;
      }
      console.log(`  → [${position}] ${book.path} (complex, ${leaves.length} leaves)`);
      for (const leaf of leaves) {
        let leafShape;
        try {
          leafShape = await fetchSefaria(
            `${SEFARIA}/api/shape/${leaf.enTitle.replace(/ /g, "_")}`,
          );
        } catch (err) {
          console.error(`    ✗ shape failed for "${leaf.enTitle}": ${err.message}`);
          continue;
        }
        const items = Array.isArray(leafShape) ? leafShape : [leafShape];
        for (const item of items) {
          // Shape may return title/heTitle as undefined for a leaf — inject
          // the compound names we built while walking the schema.
          item.title = item.title || leaf.enTitle;
          item.heTitle = item.heTitle || leaf.heTitle;
          const rows = buildSourcesForBook(item, position, bookOffset, leaf);
          bookOffset += rows.length;
          allRows.push(...rows);
        }
      }
    } else {
      // Simple JaggedArrayNode root (the vast majority of books).
      console.log(`  → [${position}] fetching shape: ${book.path}`);
      let shape;
      try {
        shape = await fetchSefaria(`${SEFARIA}/api/shape/${book.path}`);
      } catch (err) {
        console.error(`    ✗ failed shape: ${err.message}`);
        continue;
      }
      const schema = index?.schema || {
        depth: index?.sectionNames?.length,
        addressTypes: index?.addressTypes,
      };
      const items = Array.isArray(shape) ? shape : [shape];
      for (const item of items) {
        const rows = buildSourcesForBook(item, position, bookOffset, schema);
        bookOffset += rows.length;
        allRows.push(...rows);
      }
    }
  }

  console.log(`Built ${allRows.length} source row(s).`);

  if (dryRun) {
    const sample = allRows.slice(0, 3);
    console.log("Sample:", JSON.stringify(sample, null, 2));
    console.log(`(stopping — dry-run)`);
    return;
  }

  // Upload in batches.
  const batches = chunk(allRows, BATCH_SIZE);
  console.log(`Posting ${batches.length} batch(es) of up to ${BATCH_SIZE} to ${host}/api/sources …`);

  let totalInserted = 0;
  for (let i = 0; i < batches.length; i++) {
    const batch = batches[i];
    process.stdout.write(`  batch ${i + 1}/${batches.length} (${batch.length} rows) … `);
    let res;
    try {
      res = await postBatch(host, secret, batch);
    } catch (err) {
      console.error(`✗ network error: ${err.message}`);
      process.exit(1);
    }
    if (res.status === 201 && res.body && res.body.success) {
      const inserted = res.body.data.inserted;
      totalInserted += inserted;
      console.log(`✓ inserted=${inserted} (skipped=${batch.length - inserted})`);
    } else {
      console.error(`✗ status=${res.status}`);
      console.error(JSON.stringify(res.body, null, 2));
      process.exit(1);
    }
  }

  console.log(`Done. Inserted ${totalInserted}/${allRows.length} new rows (rest were duplicates by id).`);
}

main().catch((err) => { console.error(err); process.exit(1); });
