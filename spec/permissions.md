<!-- Part of the system spec (see "Spec Consistency Rule" in CLAUDE.md). Moved out of CLAUDE.md on 2026-12-22. Read when adding or changing any permission, role capability, or visibility / status-based access. -->

# 🔒 Permissions

## Visibility-based

Draft revisions are PRIVATE to their owner:

- A revision in `Draft` status is visible ONLY to its `createdByUserId` (the owner)
- Any other user — including Admin, Senior, Moderator, and unauthenticated visitors — MUST be treated as if the draft does not exist (404 / `notFound()`)
- Applies to all surfaces: every page that renders a revision, every API endpoint that returns one, and any list that would otherwise expose drafts of others, the export included (`spec/local-workspace.md`)
- `Pending`, `Approved`, `Rejected`, and `Obsolete` revisions are public (no owner gate at the view layer; role/status gates still apply to actions)

## Status-based

Only verified users may:

- create revisions
- agree with a revision or with an opinion
- write responses
- create and edit print lists

Pending users:

- read-only, except that they may withdraw what they wrote before (relevant after a verification was revoked): unpublish or delete an opinion, withdraw an agreement with an opinion, retract or delete a revision, and delete a minor change request on it, a pending image or a print list
- request verification
- connect a computer that reads the export in their name, and disconnect it. An access token gives reading only, is accepted only by `/api/export`, and is seen and revoked only by its owner

## Role-based (hierarchical: Admin > Senior > Moderator > User)

Each higher role inherits all permissions of the roles below it.

### User (default)
- no elevated permissions

### Moderator
- approve / reject images
- approve / reject minor change requests
- merge Topics and Sages

### Senior (inherits Moderator)
- approve pending revisions (system override)
- reject pending revisions
  - a rejection by a Senior is final
  - rejection must include a note/message
  - revision author must be notified
- create / edit / delete minor change requests on any revision
- directly verify a Pending user from the admin users page, without requiring an existing VerificationRequest
- revoke verification of a verified user (only allowed when the target's role is `User`)

### Admin (inherits Senior)
- manage user roles (grant, change, demote — including assigning other Admins)
