<!-- Part of the system spec (see "Spec Consistency Rule" in CLAUDE.md). Moved out of CLAUDE.md on 2026-12-22. Read when touching images, their visibility or their storage. -->

## Images

Fields:

- id
- revisionId
- url
- uploadedByUserId
- status (PendingApproval | Approved | Rejected)

### Visibility

The image file itself is served statically from `public/uploads/images/` (no auth). The "only approved images are visible" rule is enforced at **render time** in the TipTap `uploadedImage` node:

- **Revision owner** (`currentUser.id === revision.createdByUserId`) — always sees the image inline in the content, regardless of status.
- **Any other viewer** — sees the image inline only when `status === 'Approved'`. For `PendingApproval`, a placeholder is rendered in place of the `<img>` (text: `"📷 תמונה ממתינה לאישור הניהול"`). For `Rejected`, nothing is rendered at all (no placeholder).

The status is NOT stored inside the TipTap content JSON. The `uploadedImage` node carries `src` and `imageId` only; the renderer looks up the current status from the DB via the `ImageVisibilityProvider` context (`isOwner`, `imageStatuses: Record<imageId, ImageStatus>`), which each page populates server-side.

No per-image status indicator is shown in the body to the owner. The `RevisionImages` sidebar shows per-image status badges and, when at least one image is pending, displays the note `"תמונות שטרם אושרו אינן גלויות למשתמשים אחרים עד לאישור הניהול"`.

---

# 🖼 Image Storage

- Images are stored locally on the filesystem (current phase) under `public/uploads/images/` and are served statically by Next.js with no auth gate
- URL field stores the relative path to the file
- Approval-based visibility is enforced at render time only — see "Images → Visibility" above for the rule
