/**
 * Local web GUI for editing `output/books_selection.json`.
 *
 * Usage:
 *   node gui_server.js
 * Then open http://localhost:7321 in a browser.
 *
 * Features:
 *   - Collapsible tree grouped by top-level category, then by full category path
 *   - Per-book checkbox, shift-click for range selection, per-group select/clear
 *   - Auto-save on every change (debounced ~300ms), atomic write via tmp+rename
 *   - Search (Hebrew title / English name / category / path)
 */

const http = require("http");
const fs = require("fs");
const path = require("path");

const OUT_DIR = path.join(__dirname, "output");
const FILE = path.join(OUT_DIR, "books_selection.json");
const TMP = FILE + ".tmp";
const PORT = 7321;

if (!fs.existsSync(FILE)) {
  console.error(`Missing ${FILE}`);
  console.error(`Run \`node select_books.js\` first to produce it.`);
  process.exit(1);
}

let data = JSON.parse(fs.readFileSync(FILE, "utf-8"));
const byPath = new Map(data.map((b) => [b.path, b]));

let writing = false;
let queued = false;
function persist() {
  if (writing) {
    queued = true;
    return;
  }
  writing = true;
  fs.writeFile(TMP, JSON.stringify(data, null, 2), "utf-8", (err) => {
    if (err) {
      writing = false;
      console.error("write tmp failed:", err);
      return;
    }
    fs.rename(TMP, FILE, (err2) => {
      writing = false;
      if (err2) console.error("rename failed:", err2);
      if (queued) {
        queued = false;
        persist();
      }
    });
  });
}

const HTML = `<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<title>בחירת ספרים — Sefaria Indexes</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: "Segoe UI", -apple-system, Helvetica, Arial, "Noto Sans Hebrew", sans-serif; margin: 0; background: #f5f5f7; color: #1f1f23; }
  header { position: sticky; top: 0; background: #fff; padding: 12px 16px; border-bottom: 1px solid #e0e0e3; z-index: 10; display: flex; align-items: center; gap: 12px; flex-wrap: wrap; box-shadow: 0 1px 3px rgba(0,0,0,0.04); }
  header h1 { font-size: 17px; margin: 0; }
  #search { flex: 1; min-width: 220px; padding: 6px 10px; border: 1px solid #c8c8cc; border-radius: 6px; font-size: 14px; }
  #stats { font-size: 13px; color: #444; white-space: nowrap; }
  #status { font-size: 13px; min-width: 90px; text-align: center; }
  #status.saving { color: #b07a00; }
  #status.saved { color: #2e8b3a; }
  #status.error { color: #c8230f; }
  .header-btn { padding: 5px 10px; border: 1px solid #c8c8cc; background: #fff; border-radius: 6px; cursor: pointer; font-size: 13px; }
  .header-btn:hover { background: #f0f0f3; }
  main { padding: 12px 16px 60px; }
  details.cat { background: #fff; border: 1px solid #e0e0e3; border-radius: 8px; margin-bottom: 8px; overflow: hidden; }
  details.cat > summary { padding: 10px 14px; cursor: pointer; font-weight: 600; user-select: none; display: flex; align-items: center; gap: 8px; list-style: none; }
  details.cat > summary::-webkit-details-marker { display: none; }
  details.cat > summary::before { content: "▸"; display: inline-block; transition: transform 0.15s; font-size: 11px; color: #888; width: 12px; }
  details.cat[open] > summary::before { transform: rotate(90deg); }
  details.subcat { margin: 2px 16px 4px 16px; border-right: 2px solid #eee; }
  details.subcat > summary { padding: 5px 10px; cursor: pointer; font-size: 14px; color: #444; user-select: none; display: flex; align-items: center; gap: 6px; list-style: none; }
  details.subcat > summary::-webkit-details-marker { display: none; }
  details.subcat > summary::before { content: "▸"; display: inline-block; transition: transform 0.15s; font-size: 10px; color: #999; width: 10px; }
  details.subcat[open] > summary::before { transform: rotate(90deg); }
  .book-list { padding: 2px 22px 6px 10px; }
  .book { display: flex; align-items: center; gap: 8px; padding: 3px 6px; border-radius: 4px; cursor: pointer; line-height: 1.5; }
  .book:hover { background: #f0f0f3; }
  .book input[type="checkbox"] { width: 16px; height: 16px; cursor: pointer; flex-shrink: 0; margin: 0; }
  .book.checked { background: #e8f5ea; }
  .book.checked:hover { background: #d6eddb; }
  .book .he { font-size: 15px; }
  .book .en { font-size: 12px; color: #6b6b70; }
  .group-actions { margin-right: auto; display: flex; gap: 4px; }
  .group-actions button { background: #fff; border: 1px solid #c8c8cc; padding: 2px 8px; border-radius: 4px; cursor: pointer; font-size: 12px; }
  .group-actions button:hover { background: #f0f0f3; }
  .count { font-size: 13px; color: #6b6b70; font-weight: normal; }
  .count.has-sel { color: #2e8b3a; font-weight: 600; }
  .empty { padding: 30px; text-align: center; color: #888; }
  .hint { font-size: 12px; color: #888; }
</style>
</head>
<body>
<header>
  <h1>בחירת ספרים</h1>
  <input id="search" type="text" placeholder="חיפוש... (שם / קטגוריה / path)" />
  <button class="header-btn" id="expandAll">פתח הכל</button>
  <button class="header-btn" id="collapseAll">סגור הכל</button>
  <span id="stats">—</span>
  <span id="status">טוען...</span>
</header>
<main id="tree"><div class="empty">טוען נתונים...</div></main>
<script>
const state = {
  books: [],
  flatVisible: [],     // book indices in current visible order (for shift-click range)
  lastClickedVis: null,
  openKeys: new Set(), // keys of <details> elements that should be open
  pending: new Map(),  // path -> include (queued for save)
  saveTimer: null,
};

async function load() {
  try {
    const res = await fetch('/api/data');
    state.books = await res.json();
    // Default: open top-level categories (just the cat:Tanakh etc), keep subcats closed
    render();
    setStatus('saved', 'נטען');
  } catch (e) {
    setStatus('error', 'שגיאה בטעינה: ' + e.message);
  }
}

function render() {
  const q = document.getElementById('search').value.trim().toLowerCase();
  const tree = document.getElementById('tree');
  tree.innerHTML = '';
  state.flatVisible = [];

  // Build a recursive category tree.
  // Each node: { children: Map<name, node>, books: [bookIndices at this exact path], total, sel }
  const root = { children: new Map(), books: [], total: 0, sel: 0 };
  for (let i = 0; i < state.books.length; i++) {
    const b = state.books[i];
    if (q && !matchSearch(b, q)) continue;
    const cats = (b.categories && b.categories.length) ? b.categories : ['(uncategorized)'];
    let node = root;
    for (const c of cats) {
      if (!node.children.has(c)) node.children.set(c, { children: new Map(), books: [], total: 0, sel: 0 });
      node = node.children.get(c);
      node.total++;
      if (b.include) node.sel++;
    }
    node.books.push(i);
  }

  if (root.children.size === 0) {
    tree.innerHTML = '<div class="empty">אין תוצאות לחיפוש "' + escapeHtml(q) + '"</div>';
    updateStats();
    return;
  }

  const expandAll = q.length > 0;
  for (const [name, node] of root.children) {
    tree.appendChild(renderNode(name, node, name, 0, expandAll));
  }
  updateStats();
}

function renderNode(name, node, pathKey, depth, expandAll) {
  const cls = depth === 0 ? 'cat' : 'subcat';
  const details = mkDetails(cls, pathKey, expandAll || state.openKeys.has(pathKey));

  const summary = document.createElement('summary');
  summary.appendChild(text(name + ' '));
  const cnt = mkSpan('count' + (node.sel ? ' has-sel' : ''), '(' + node.sel + ' / ' + node.total + ')');
  summary.appendChild(cnt);

  const actions = document.createElement('span');
  actions.className = 'group-actions';
  const allIds = [];
  collectAllBookIds(node, allIds);
  actions.appendChild(mkBtn('סמן הכל', (e) => { e.preventDefault(); e.stopPropagation(); setMany(allIds, true); }));
  actions.appendChild(mkBtn('נקה', (e) => { e.preventDefault(); e.stopPropagation(); setMany(allIds, false); }));
  summary.appendChild(actions);
  details.appendChild(summary);

  // Child category nodes first (sub-folders)
  for (const [childName, childNode] of node.children) {
    details.appendChild(renderNode(childName, childNode, pathKey + ' > ' + childName, depth + 1, expandAll));
  }

  // Then books that live exactly at this node's path
  if (node.books.length > 0) {
    const list = document.createElement('div');
    list.className = 'book-list';
    for (const i of node.books) {
      const visIdx = state.flatVisible.length;
      state.flatVisible.push(i);
      const b = state.books[i];
      const row = document.createElement('label');
      row.className = 'book' + (b.include ? ' checked' : '');
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = !!b.include;
      cb.dataset.idx = visIdx;
      cb.addEventListener('click', onCheckboxClick);
      row.appendChild(cb);
      const he = mkSpan('he', b.heTitle || b.name);
      row.appendChild(he);
      if (b.heTitle && b.heTitle !== b.name) {
        row.appendChild(mkSpan('en', ' · ' + b.name));
      }
      list.appendChild(row);
    }
    details.appendChild(list);
  }

  return details;
}

function collectAllBookIds(node, out) {
  for (const i of node.books) out.push(i);
  for (const child of node.children.values()) collectAllBookIds(child, out);
}

function mkDetails(cls, key, open) {
  const d = document.createElement('details');
  d.className = cls;
  d.dataset.key = key;
  if (open) d.open = true;
  d.addEventListener('toggle', () => {
    if (d.open) state.openKeys.add(key);
    else state.openKeys.delete(key);
  });
  return d;
}
function mkSpan(cls, txt) { const s = document.createElement('span'); s.className = cls; s.textContent = txt; return s; }
function mkBtn(label, handler) { const b = document.createElement('button'); b.textContent = label; b.addEventListener('click', handler); return b; }
function text(s) { return document.createTextNode(s); }
function escapeHtml(s) { return s.replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])); }

function onCheckboxClick(e) {
  const idx = parseInt(e.currentTarget.dataset.idx, 10);
  const newVal = e.currentTarget.checked;
  if (e.shiftKey && state.lastClickedVis !== null && state.lastClickedVis !== idx) {
    const [lo, hi] = state.lastClickedVis <= idx ? [state.lastClickedVis, idx] : [idx, state.lastClickedVis];
    const bookIdxs = [];
    for (let k = lo; k <= hi; k++) bookIdxs.push(state.flatVisible[k]);
    setMany(bookIdxs, newVal);
  } else {
    setMany([state.flatVisible[idx]], newVal);
  }
  state.lastClickedVis = idx;
}

function setMany(bookIndices, include) {
  let changed = false;
  for (const i of bookIndices) {
    if (state.books[i].include !== include) {
      state.books[i].include = include;
      state.pending.set(state.books[i].path, include);
      changed = true;
    }
  }
  if (!changed) return;
  render();
  scheduleSave();
}

function matchSearch(b, q) {
  if (b.name && b.name.toLowerCase().includes(q)) return true;
  if (b.heTitle && b.heTitle.includes(q)) return true;
  if (b.path && b.path.toLowerCase().includes(q)) return true;
  if (b.categories && b.categories.some(c => c.toLowerCase().includes(q))) return true;
  return false;
}

function updateStats() {
  const total = state.books.length;
  const sel = state.books.filter(b => b.include).length;
  document.getElementById('stats').textContent = 'מסומנים: ' + sel + ' / ' + total;
}

function setStatus(cls, msg) {
  const el = document.getElementById('status');
  el.className = cls;
  el.textContent = msg;
}

function scheduleSave() {
  if (state.saveTimer) clearTimeout(state.saveTimer);
  setStatus('saving', 'שומר...');
  state.saveTimer = setTimeout(flush, 300);
}

async function flush() {
  if (state.pending.size === 0) return;
  const updates = [...state.pending.entries()].map(([p, inc]) => ({ path: p, include: inc }));
  state.pending.clear();
  try {
    const res = await fetch('/api/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ updates }),
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    setStatus('saved', 'נשמר ✓');
  } catch (e) {
    for (const u of updates) if (!state.pending.has(u.path)) state.pending.set(u.path, u.include);
    setStatus('error', 'שגיאה: ' + e.message);
    setTimeout(flush, 1500);
  }
}

document.getElementById('search').addEventListener('input', () => {
  state.lastClickedVis = null;
  render();
});
document.getElementById('expandAll').addEventListener('click', () => {
  document.querySelectorAll('details').forEach(d => { d.open = true; state.openKeys.add(d.dataset.key); });
});
document.getElementById('collapseAll').addEventListener('click', () => {
  document.querySelectorAll('details').forEach(d => { d.open = false; state.openKeys.delete(d.dataset.key); });
});

load();
</script>
</body>
</html>`;

const server = http.createServer((req, res) => {
  if (req.method === "GET" && (req.url === "/" || req.url === "/index.html")) {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(HTML);
    return;
  }
  if (req.method === "GET" && req.url === "/api/data") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(data));
    return;
  }
  if (req.method === "POST" && req.url === "/api/update") {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      try {
        const msg = JSON.parse(body);
        const updates = Array.isArray(msg.updates) ? msg.updates : [msg];
        let changed = 0;
        for (const u of updates) {
          const b = byPath.get(u.path);
          if (b && b.include !== !!u.include) {
            b.include = !!u.include;
            changed++;
          }
        }
        if (changed > 0) persist();
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true, changed }));
      } catch (e) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: e.message }));
      }
    });
    return;
  }
  res.writeHead(404);
  res.end("not found");
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Books selection GUI ready at: http://localhost:${PORT}`);
  console.log(`Editing: ${FILE}`);
  console.log(`Press Ctrl+C to stop.`);
});
