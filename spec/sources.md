<!-- Part of the system spec (see "Spec Consistency Rule" in CLAUDE.md). Moved out of CLAUDE.md on 2026-12-22. Read when touching sources, the sources loader, the books list, or missing sources. -->

## Sources

A predefined reference table (loaded via a secret-protected admin endpoint, not user-created).

Fields:

- id
- book
- label
- path (Sefaria API path)
- index (for sorting)

### Loader endpoint

`POST /api/sources` is the **only** write surface for the `Source` table — there is no user-facing UI for creating, editing, or deleting sources.

- **Auth:** `Authorization: Bearer <secret>` header. The secret is read from `process.env.SOURCES_ADMIN_SECRET`. Missing/incorrect token → 401. Missing env var → 500.
- **Body:** `{ sources: [{ id?, book, label, path, index }, ...] }` (Zod-validated). `id` is optional; supplying it allows idempotent re-runs (re-inserting the same `id` is silently skipped via `createMany skipDuplicates: true`). When omitted, a fresh cuid is generated and re-runs will create duplicates — callers that want idempotency MUST supply stable ids.
- **Response:** `{ inserted: number }` with HTTP 201.
- **Cache:** the GET endpoint serves from an in-process memory cache in `lib/sources-cache.ts` (Next.js `unstable_cache` is unusable here — the serialized table exceeds its 2MB per-entry limit). On successful POST, the handler clears the cache so subsequent reads see the new rows. The admin endpoint `POST /api/admin/cache/reset-sources` exposes the same invalidation for manual use.

Trigger: UI button or Shift+2. Searchable select shows sources by label.

Behavior:
- On selection: `[n]` citation marker inserted at cursor (Wikipedia-style). Footer entry appended with number + label
- Numbering reflects document order (top to bottom)
- On hover over citation: fetch source text from **Sefaria API** using source's `path`, display in tooltip
- On insert: added to sourcesSnapshot. On delete: removed from snapshot
- **Abstract support:** separate button adds source to sourcesSnapshot without inserting a citation into the body
- **Sidebar panel:** always visible next to editor, shows all current sources with delete option. Deleting a non-abstract source also removes all of its citation nodes from the body (numbering of the remaining footnotes shifts accordingly). Abstract sources appear only in the sidebar and not in the numbered footer.

### sourcesSnapshot entry shape

Each entry in a revision's / article's `sourcesSnapshot` JSON array has the shape `{ id, label, book, index }`. `book` and `index` are denormalized from the `Source` table at write time so the `/articles` table can sort by `Source.index` and filter by `Source.book` without joining the `Source` table for every query. Pre-2026-05-20 snapshots that predate this denormalization are backfilled by `scripts/backfill-source-snapshots.ts`.

### Books list endpoint

`GET /api/sources/books` returns a deduplicated, sorted array of `Source.book` values. Used by the books filter in the `/articles` table. Served from an in-process memory cache (`lib/books-cache.ts`) and invalidated together with the sources cache (via `POST /api/sources` and `POST /api/admin/cache/reset-sources`).

### Missing Sources

- "Missing Source" button at bottom of sources dropdown
- Inserts numbered citation. Footer entry shows free-form text written by user
- NOT added to sourcesSnapshot
- Recorded in **MissingSources** table with link to article for admin review

### MissingSources Entity

- id
- revisionId
- citationNumber
- text (free-form description)
- createdByUserId
- createdAt
