<!-- Part of the system spec (see "Spec Consistency Rule" in CLAUDE.md). Moved out of CLAUDE.md on 2026-12-22. Read when touching agreements, revision approval, editing rules, or the minor change flow. -->

# 🤝 Agreement System

Fields:

- id
- revisionId
- userId
- createdAt

Rules:

- one per user per revision
- cannot agree with own revision

Policy:

- fixed threshold: 35 agreements
- threshold value must come from a central configuration file (never hardcoded in domain logic)
- no role weighting and no dynamic threshold logic

---

# ✅ Revision Approval

A revision is approved when:

1. It reaches 35 agreements OR
2. Approved manually by Admin or Senior (system override)

Additionally:

- Admin and Senior CAN reject pending revisions; a rejection is final. A Senior rejection must include a note/message.

When approved:

- becomes official article revision
- competing Pending revisions for the same article are rejected (not deleted)

Exception:

- if approval happens through Minor Change flow, competing revisions are NOT rejected

---

# ✏️ Editing Rules

If revision has agreements:

- Any edit will RESET agreements
- User MUST be warned BEFORE editing

Exception:

- system-approved minor change edits preserve agreements

---

# 🔁 Minor Change Flow (REQUIRED)

Allows editing WITHOUT losing agreements.

Flow:

1. User requests a minor change.
   - The revision creator can always request a minor change on their own revision.
   - Admin and Senior can also create a minor change request on any revision (even one they do not own).
2. Admin, Senior, or Moderator reviews and decides whether the change is minor.
3. If approved → agreements preserved.

Rules:

- there is no strict automatic definition of minor change
- only system-approved minor changes preserve agreements
- only one Pending minor change request per revision at a time
- minor change requests can only be created for revisions in `Pending` status
- Admin and Senior may also edit or delete a minor change request on any revision
- on the revision's own MCRs, the revision creator retains full edit/delete rights regardless of who created the request
- when the MCR editor is first opened (no existing pending MCR for the revision), the editor is pre-filled with the parent revision's current `title` and `content`. The user then edits these to form the minor-change proposal.
