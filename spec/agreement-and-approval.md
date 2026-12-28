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

- fixed threshold: 2 agreements. A revision that already has enough when the threshold is lowered is approved by the next agreement, or manually
- threshold value must come from a central configuration file (never hardcoded in domain logic)
- no role weighting and no dynamic threshold logic

---

# ✅ Revision Approval

A revision is approved when:

1. It reaches the threshold of agreements OR
2. Approved manually by Admin or Senior (system override)

Additionally:

- Admin and Senior CAN reject pending revisions; a rejection is final. A Senior rejection must include a note/message.

When approved:

- becomes official article revision
- competing Pending revisions for the same article are rejected (not deleted)

Exception:

- if the revision reaches the agreement threshold after a minor change was approved on it, competing Pending revisions are NOT rejected

In every approval:

- competing Drafts for the same article become Obsolete
- the approval, all its side-effects, its audit logs and its notifications happen in one transaction. The audit log's `trigger` tells `manual` from `agreement_threshold`; for the latter the acting user is the one whose agreement reached the threshold
- of two conflicting actions at the same moment (approve and reject, two competing approvals, two last agreements) the first wins and the other gets 409 `CONFLICT`
- every action that changes a revision's status, and creating a revision of an article, waits for an approval in progress on the same article. So an approval never leaves behind an open proposal that is based on the text it replaced
- a decision belongs to the text it was made on. Approving a revision, approving a minor change and agreeing send the `version` of the text on the page (`domain/revision/text-version.ts`); if the text has changed since, the action fails with 409 `CONFLICT` and asks to refresh. For a minor change the version covers both the request and the revision under it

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
- approving a request applies it to the Pending revision; the article changes only when the revision itself is approved
- when a revision leaves `Pending` its open request can no longer be applied: an approval, a rejection or becoming Obsolete marks it Rejected, and retracting the revision to a draft deletes it
- when the MCR editor is first opened (no existing pending MCR for the revision), the editor is pre-filled with the parent revision's current `title` and `content`. The user then edits these to form the minor-change proposal.
