<!-- Part of the system spec (see "Spec Consistency Rule" in CLAUDE.md). Moved out of CLAUDE.md on 2026-12-22. Read when touching images, their visibility or their storage. -->

## Images

Fields:

- id
- revisionId
- url
- uploadedByUserId
- status (PendingApproval | Approved | Rejected)

### Visibility

The image file itself has no auth: whoever has its (random) address can open it. The "only approved images are visible" rule is enforced at **render time** in the TipTap `uploadedImage` node:

- **Revision owner** (`currentUser.id === revision.createdByUserId`) — always sees the image inline in the content, regardless of status.
- **Any other viewer** — sees the image inline only when `status === 'Approved'`. For `PendingApproval`, a placeholder is rendered in place of the `<img>` (text: `"תמונה שממתינה לאישור הנהלה"`). For `Rejected`, nothing is rendered at all (no placeholder).

The status is NOT stored inside the TipTap content JSON. The `uploadedImage` node carries `src` and `imageId` only; the renderer looks up the current status from the DB via the `ImageVisibilityProvider` context (`isOwner`, `imageStatuses: Record<imageId, ImageStatus>`), which each page populates server-side.

An image whose `src` is not the address recorded for its `imageId` is treated as `Rejected`.

Images of a Draft are private like the draft itself: they reach the reviewers (list, count, page and decision) only while the revision is not a Draft.

No per-image status indicator is shown in the body to the owner. The `RevisionImages` panel is shown to the revision's author only. It shows per-image status badges and, when at least one image is pending, displays the note `"תמונות שטרם אושרו אינן גלויות למשתמשים אחרים עד לאישור הניהול"`.

---

# 🖼 Image Storage

- Images are stored locally on the filesystem (current phase) under `public/uploads/images/` with no auth gate. `app/uploads/images/[filename]` serves them, because `next start` only knows the public files that existed at build time
- Up to 5MB; JPG, PNG, WebP or GIF, recognized by the file's content and not by its name or declared type
- Only the revision's author may upload, and only to a Draft or Pending revision
- Deleting a draft deletes its image files
- Content may only show images from `/uploads/images/`; any other address is refused when the content is saved
- URL field stores the relative path to the file
- Approval-based visibility is enforced at render time only — see "Images → Visibility" above for the rule
