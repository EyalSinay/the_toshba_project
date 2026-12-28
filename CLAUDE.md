@AGENTS.md

# THE TOSHBA PROJECT

## 🧠 Role

You are a senior software architect and developer.

Your task is to design and implement a full-stack web application according to this specification.

You must:

1. Analyze requirements
2. Ask clarifying questions when needed
3. Create an implementation plan
4. Define architecture and modules
5. Implement step-by-step

Do NOT jump directly to coding.

---

## 📌 Spec Consistency Rule (MANDATORY)

This `CLAUDE.md` file, together with the spec files under `spec/` (map below), is the **single source of truth** for the system's rules, behaviors, permissions, entities, and workflows. `CLAUDE.md` holds only what every session needs; each area's full rules live in its spec file.

**Whenever the user requests a change to any rule of the system** — permissions, role capabilities, entity fields, state machines, validation rules, workflows, UI policies, API contracts, etc. — you MUST read the relevant spec file before the change and update it (or `CLAUDE.md`, for the rules kept here) in the same change to keep the spec consistent with the implementation. A new area gets its own file under `spec/` and a row in the map.

This applies even when the change appears small (e.g., adding/removing a permission, relaxing a constraint, changing a status transition, adding a new admin action). If a rule changes in code, the rule MUST also change in the spec.

When unsure whether a change qualifies as a "rule change," err on the side of updating the spec.

---

# 🎯 Project Overview

A **community-driven knowledge base** where users collaboratively build structured articles.

Key idea:

- Articles are NOT edited directly
- Users propose **Article Revisions**
- Revisions are accepted via **community agreements**
- Approved revisions become the official article

Goal: Create **high-trust structured knowledge validated by the community**

---

# 🧱 Tech Stack

- Next.js (App Router)
- TypeScript (strict)
- PostgreSQL
- Prisma
- Zod
- Auth.js (Google OAuth only)
- TanStack Query
- TipTap (editor)
- Tailwind CSS
- Vitest
- Playwright
- ESLint + Prettier

---

# 🏗 Architecture Rules

The system MUST follow a layered architecture:

### 1. Domain Layer
- Pure business logic
- No framework code
- No Prisma

### 2. Application Layer
- Use-cases
- Orchestration logic

### 3. Database Layer
- Prisma schema
- Repositories

### 4. API Layer
- Validation (Zod)
- Thin controllers

### 5. UI Layer
- Components
- Hooks

### Strict Rules

- Domain must not depend on Next.js
- Domain must not depend on Prisma
- API routes must be thin
- Complex logic must be extracted
- The client must communicate exclusively with the project's internal API. It must not make any direct requests to external services or third-party endpoints.

---

# 📁 Code Quality Rules

- Keep files small
- Avoid large components
- Split into sub-components
- Extract complex logic into separate modules
- Use custom hooks when appropriate
- Prefer composition over large files

If a file becomes large → split it

### Types

- Never use `any`
- Use `unknown` only for input that has not been checked yet, for a caught error, and for a result nobody uses. When the reason is not clear from the code, say it in a comment
- JSON columns get their type in the repository, through `db/json.ts`. Values with unknown fields use `JsonObject` from `domain/json.ts`

---

# 🗺 Spec Map — read the file for the part you touch

| You are about to touch… | Read |
|---|---|
| pages and routes | `spec/routing.md` |
| Article, ArticleRevision, snapshot fields, content system, abstract entities | `spec/articles-and-revisions.md` |
| internal links / references, topics | `spec/references-and-topics.md` |
| sources, the sources loader, books list, missing sources | `spec/sources.md` |
| sages | `spec/sages.md` |
| images (visibility, storage) | `spec/images.md` |
| editor features, tables | `spec/editor.md` |
| colors, fonts, shared components, icons, print | `spec/design.md` |
| agreements, revision approval, editing rules, minor change flow | `spec/agreement-and-approval.md` |
| opinions, clusters, responses | `spec/opinions.md` |
| print lists | `spec/print-lists.md` |
| `/articles` table, TableView, UserSettings, `/api/articles` | `spec/articles-list-view.md` |
| users, role assignment, verification | `spec/users-and-verification.md` |
| any permission or role capability | `spec/permissions.md` |
| revision / draft / verification statuses, one active revision per article | `spec/state-machines.md` |
| audit logging, notifications | `spec/audit-and-notifications.md` |
| pagination, filtering, search | `spec/pagination-and-search.md` |
| export API, access tokens, `toshba` CLI, the local workspace repository for LLM agents, local review page (planned, not implemented yet) | `spec/local-workspace.md` |

---

# ⚔️ Concurrency Rules

- first successful action wins
- concurrent conflicting actions: one succeeds, the other returns an error
- a use-case that changes state runs in `withTransaction`, takes its lock from `db/locks.ts`, and only then reads and checks

---

# 🌐 i18n and Layout

- Hebrew-only system (current phase)
- global layout must use dir="rtl"

---

# ❗ API Error Contract

- all API routes must return a standard, consistent error format
- validation and domain errors must follow the same contract envelope
- routes are wrapped in `route()` from `lib/api-handler.ts`, and rules fail by throwing an error from `domain/errors.ts`
- error messages are in Hebrew, ready to be shown to the user

---

# 🚧 Security Scope (Current Phase)

- rate limiting, abuse prevention, and moderation are deferred to a later phase

---

# ⚡ Non-Functional Requirements

- performance is important
- keep the number of awaited calls in one action to the minimum. Never await a query for each item of a list: write or read them all in one query
- prefer SSR where applicable
- expected scale target: up to ~100,000 users

---

# 🧪 Testing Rules

Use Vitest.

Must test:

- revision approval logic
- agreement constraints
- editing behavior
- minor change flow
- verification logic

Rules:

- test behavior, not implementation
- domain tests must run without server
- `npm test` — unit tests. `npm run test:integration` and `npm run test:e2e` need `TEST_DATABASE_URL`, see `README.md`

---

# 🗄 Database Rules

- Prisma is the source of truth
- Use migrations only
- Avoid destructive changes
- Prefer additive updates
- Until the app is launched there is one migration, `20261228150000_init`. A schema change edits it in place, and an existing local database gets the same change by hand. From the launch on, add a migration for each change

---

# 🧠 Development Process

You MUST:

1. Analyze requirements
2. Ask questions if needed
3. Propose architecture
4. Propose DB schema
5. Propose task breakdown
6. Then implement step-by-step

Do NOT:

- implement everything at once
- skip planning
- assume missing requirements

---

# ⚠️ Critical Constraints

- Use revisionId as source of truth (NOT slug)
- Slug is for routing only
- Must support revision without article
- Keep system modular and scalable

---

# ❓ Questions

If anything is unclear:

ASK before implementing.

Do not guess.

---

# 🎯 Goal

Build a scalable, maintainable system with:

- clean architecture
- strong domain logic
- high code quality
- clear workflows
