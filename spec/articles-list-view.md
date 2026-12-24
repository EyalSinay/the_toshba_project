<!-- Part of the system spec (see "Spec Consistency Rule" in CLAUDE.md). Moved out of CLAUDE.md on 2026-12-22. Read when touching the /articles table, TableView, UserSettings, or /api/articles. -->

# 📑 Articles List View (`/articles`)

The `/articles` page renders all approved articles in a table whose state — sort, filters, search — is persistable per-user as a **TableView**.

## Columns

| Column | Source | Sort key | Filter |
|--------|--------|----------|--------|
| כותרת | `Article.title` | alphabetical | — |
| מקורות | snapshot's `sourcesSnapshot` (labels joined) | `(Article.minBookIndex, Article.minStartSourceIndex)` — composite, book first | (1) by `Source.book` (multi-select), AND (2) by specific source-id (typeahead, OR within selection; matches any range that contains the source) |
| נושאים | snapshot's `topicsSnapshot` (texts joined) | `jsonb_array_length(topicsSnapshot)` — count of topics | by topic id (multi-select, search-as-you-type) |
| חכמים | snapshot's `sagesSnapshot` (texts joined) | `jsonb_array_length(sagesSnapshot)` — count of sages | by sage id (multi-select, search-as-you-type) |
| עדכון אחרון | `Article.updatedAt` | by timestamp | — |

## Rules

- All sort / filter operations work against the **current snapshot** (no revision JOIN), except the "include content" search toggle which adds a JOIN against `ArticleRevision.content`.
- Every change to sort, filters, or search resets pagination to the first page.
- Quick search box matches `Article.title` (case-insensitive `ILIKE`). When the "גם בתוכן המאמרים" checkbox is on, the match also runs against the current revision's `content` JSON serialized as text (the typed text is escaped the same way, so quotation marks are found). The search box acts as an additional filter — combined with the other column filters via `AND`.
- The default direction per column:
  - title — ASC
  - sources (`minBookIndex`, then `minStartSourceIndex`) — ASC, NULLS LAST
  - topics — DESC (most topics first)
  - sages — DESC
  - updatedAt — DESC
- All NULL sort keys are pushed to the end regardless of direction (`NULLS LAST`).

## Sources filter UX

Single popover under the מקורות column header with two stacked sections (AND semantics across sections; OR within each):

**Section 1 — ספר.**
- The list of books is fetched once from `GET /api/sources/books` and cached client-side for the page lifecycle.
- Multi-select with checkbox per book + a local search box (substring filter over the list).
- "סימון הכול" selects all visible (post-search-filter) books; "ניקוי הבחירה" clears the selection.
- Selecting multiple books filters articles whose `sourcesSnapshot` contains an entry with ANY of the selected `book` values. Implemented server-side via Postgres `@>` containment queries backed by a GIN(`jsonb_path_ops`) index on `ArticleSnapshot.sourcesSnapshot`.

**Section 2 — מקור מסוים.**
- Typeahead input over the in-memory sources cache (top 50 matches, normalized Hebrew punctuation).
- Selected sources are shown as chips at the top of the section.
- An article matches if ANY of its snapshot ranges **contains** the selected source — i.e. `range.bookIndex == X.bookIndex AND range.startSourceIndex <= X.sourceIndex <= range.endSourceIndex`. The server resolves the source id → `(bookIndex, sourceIndex)` via the sources cache and emits one `jsonb_path_exists @?` condition per selected source (OR-joined). Same GIN index supports this operator.
- The view config stores both `{ id, text }` per chip; the server filtering uses `id` only.

## Topics / Sages filter UX

- Same combobox shape as the editor's topic/sage panels: a search input fires `GET /api/topics?search=...` (or `/api/sages?search=...`, limited to 50 matches) on debounce, and the list shows currently-selected chips at the top followed by search results.
- Multi-select; OR semantics across the chosen entries.
- The view config stores both `{ id, text }` per chip — the `text` is a snapshot used for chip display so the popover doesn't need a separate lookup. Server-side filtering ignores `.text` and matches on `.id` only.
- `GET /api/topics` and `GET /api/sages` are **public reads** (no auth) so anonymous visitors can use these filters. The `POST` endpoints remain gated to verified users (existing rule).

## TableView entity

Per-user saved configurations of the `/articles` table.

Fields:

- id
- userSettingsId (FK to `UserSettings`)
- name (user-visible label)
- scope (currently always `"articles"`; reserved for future surfaces like opinion lists / revision lists)
- config (JSON — Zod-validated; see shape below)
- createdAt
- updatedAt (`@updatedAt`)

`config` shape (validated by `articlesViewConfigSchema` in `domain/articles-list/view-config.ts`):

```jsonc
{
  "sort":     { "col": "updatedAt" | "title" | "sources" | "topics" | "sages",
                "dir": "asc" | "desc" },
  "filters":  { "books":   ["string", ...],
                "topics":  [{ "id": "string", "text": "string" }, ...],
                "sages":   [{ "id": "string", "text": "string" }, ...],
                "sources": [{ "id": "string", "text": "string" }, ...] },
  "search":   { "text": "string", "includeContent": false }
}
```

Mutations:

- `POST /api/user/table-views` — `{ name, config }` → creates a new view in scope `articles`. Sets the new view as the active view if the user has none.
- `PATCH /api/user/table-views/:id` — `{ name?, config? }` (at least one). Only the view's owner can mutate.
- `DELETE /api/user/table-views/:id` — owner only. If the view was the active one, `UserSettings.activeTableViewId` is cleared via the FK `ON DELETE SET NULL`.
- `POST /api/user/settings/active-view` — `{ tableViewId: string | null }`. Switches the active view (or back to default with `null`).

## Default view (UI-only)

There is a synthetic "ברירת מחדל" view shown to every user (including unauthenticated). It is **not** stored in the DB — it is the sentinel for `UserSettings.activeTableViewId === null`.

- Default config: `{ sort: { col: 'updatedAt', dir: 'desc' }, filters: { books: [], topics: [], sages: [], sources: [] }, search: { text: '', includeContent: false } }`.
- Anonymous users always sit on the default view and cannot save.
- Logged-in users on the default view who change sort / filter / search are tracked as **dirty**; a "שמירה כתצוגה חדשה" button appears that opens a dialog to name and persist the current config as a new TableView (which then becomes active). The dirty state is local to the session — refreshing the page returns to clean default.

## Persistence behavior

- When a saved view is active, every sort/filter/search mutation **auto-saves** to that view via debounced `PATCH /api/user/table-views/:id` (~500ms idle), and at once when leaving the view or the page.
- When the default view is active, mutations stay client-side until the user explicitly saves.

## UserSettings entity

1:1 with User. Lazy-created on first access via `GET /api/user/settings/articles-view`.

Fields:

- id
- userId (unique FK to `User`, `onDelete: Cascade`)
- activeTableViewId — nullable FK to `TableView` (`onDelete: SET NULL`). `null` ⇒ default view.

## API contract for `/api/articles`

`GET /api/articles` accepts:

- Legacy params (unchanged): `cursor`, `limit`, `search`. When **none** of the new params below are present, the endpoint preserves its legacy behavior (cursor-by-id pagination, ordered by `createdAt DESC`) for the article autocomplete consumers.
- Table-mode params (any of these triggers the new code path):
  - `sort` ∈ {title, sources, topics, sages, updatedAt}
  - `dir` ∈ {asc, desc}
  - `books`, `topicIds`, `sageIds`, `sourceIds` — comma-separated lists. `sourceIds` is resolved server-side via the sources cache to `(bookIndex, sourceIndex)` tuples and applied as `jsonb_path_exists @?` containment checks (article matches when any of its range entries covers the requested source). Ids that are not in the sources list match nothing, so a filter with only such ids returns no articles.
  - `searchInContent` ∈ {`"1"`, `"true"`}
- In table mode, `cursor` is interpreted as an integer offset (offset-pagination). The response includes `{ items, nextCursor, total }`; `nextCursor` is the next offset as a string or `null` when the page is the last.
