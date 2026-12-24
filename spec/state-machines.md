<!-- Part of the system spec (see "Spec Consistency Rule" in CLAUDE.md). Moved out of CLAUDE.md on 2026-12-22. Read when changing revision, draft or verification statuses or transitions, or the one-active-revision constraint. -->

# 🔄 State Machines

## Revision Status

- Draft → Pending
- Pending → Draft (user can retract to draft)
- Pending → Approved
- Pending → Rejected
- Draft / Pending → Obsolete (a competing revision was approved)
- Approved, Rejected and Obsolete are immutable

## Draft Rules

- Users can have multiple drafts across different articles, but at most one active revision per article (see "One Active Revision Per Article" below)
- Drafts can be deleted

---

## One Active Revision Per Article (Hard Constraint)

A user MUST NOT have more than one **active** revision for the same article.

- "Active" = status is `Draft` or `Pending`. `Approved`, `Rejected`, and `Obsolete` are terminal/historical and do NOT count.
- Applies per `(articleId, createdByUserId)`. New-article drafts (`articleId IS NULL`) are exempt — a user may have many such drafts in parallel.
- Enforced at the database layer via a partial unique index on `(articleId, createdByUserId)` filtered to active statuses, AND at the application layer in `createRevision`.

### Behavior when a user already has an active revision for an article:
- API: creating another active revision returns HTTP 409 `CONFLICT` with the existing revision's id, so clients can redirect.
- UI: in place of the "הצע עדכון" button, the user sees a "צפייה בהצעה הקיימת שלך" link that goes to the existing draft/pending revision.

## Verification Request Status

- Pending → Approved
- Pending → Rejected
