<!-- Part of the system spec (see "Spec Consistency Rule" in CLAUDE.md). Moved out of CLAUDE.md on 2026-12-22. Read when touching Article, ArticleRevision, snapshot fields, content, or abstract entities. The per-entity sections that "below" refers to are now in references-and-topics.md, sources.md, sages.md and images.md. -->

# 🧠 Core Domain

## Article

- id
- title
- slug (auto-generated, unique, required)
- currentRevisionId
- createdAt
- updatedAt — bumped manually on every approved-snapshot swap (new revision approved OR approved minor change). NOT Prisma `@updatedAt` — we want the timestamp to reflect *approved-content* changes, not arbitrary row writes. Powers the "last modified" column on the `/articles` table.
- minBookIndex — denormalized cache of the lowest `bookIndex` across the current snapshot's `sourcesSnapshot` (null when the article has no sources). First level of the composite "מקורות" sort.
- minStartSourceIndex — among entries that share `minBookIndex`, the lowest `startSourceIndex`. Second level of the composite sort. Both columns are bumped alongside `updatedAt` and live behind a single composite index.
- createdByUserId
- sourcesSnapshot (copied from current revision)
- topicsSnapshot (copied from current revision)
- sagesSnapshot (copied from current revision)
- referencesSnapshot (copied from current revision)
- contentLength (copied from current revision)

### Rules:
- An Article is created automatically ONLY when a Revision is approved (no empty articles)
- Slug is generated automatically from the article title using hebrew-transliteration
- If slug conflicts, append incremental suffixes (-2, -3, -4) until unique
- Article MUST always have a slug
- Slug is immutable after creation (for now)
- Snapshot fields are copied from the approved revision for read performance

---

## ArticleRevision

IMPORTANT:
A revision may exist BEFORE an article exists.

Fields:

- id
- articleId (nullable)
- title
- content (JSON)
- status (Draft | Pending | Approved | Rejected | Obsolete)
- createdByUserId
- createdAt
- updatedAt

### Snapshot Fields (CRITICAL):

Each revision must store:

- sourcesSnapshot
- topicsSnapshot
- sagesSnapshot
- referencesSnapshot
- contentLength

If revision is current:
- snapshot fields are copied to the Article (see Article entity above)

### Pre-fill on creation:

- When a revision is created **for an existing article** (articleId provided), the new draft is initialized with the current revision's `title`, `content`, and snapshot fields (`sourcesSnapshot`, `topicsSnapshot`, `sagesSnapshot`, `referencesSnapshot`, `contentLength`). The user then edits these to form their proposed update.
- When a revision is created **for a new article** (no articleId), the user supplies a title and starts with empty content.

---

## Content System

Content is stored as **JSON (TipTap format)**

Supports:

- paragraphs
- inline topics, sages, sources, and references

---

## Abstract Entities

All four taggable entities — **Topics, Sources, Sages, and References** — support **abstract** usage:

- They CAN exist in the revision snapshot without appearing in the article body
- A separate UI button (or, for topics/sages, a "create + add as abstract" action when the queried text is new) adds them to the snapshot abstractly
- Abstract entries are persisted as part of the corresponding `*Snapshot` field; there is no separate "abstract" flag stored in the DB. On load, abstract entries are derived as the set difference `snapshot − inline-occurrences-in-content`
- Each entity has a sidebar surface where the user can see and delete abstract entries (see per-entity sections below)
