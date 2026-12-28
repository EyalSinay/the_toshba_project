<!-- Part of the system spec (see "Spec Consistency Rule" in CLAUDE.md). Moved out of CLAUDE.md on 2026-12-22. Read when touching opinions, clusters or responses. -->

# 💬 Opinion System (UPDATED)

## Clusters (NEW CONCEPT)

Opinion responses belong to a **Cluster**

Clusters are standalone entities (NOT tied to a specific article).

Cluster fields:

- id
- title
- introduction (optional)
- ownerUserId
- visibility:
  - Private
  - Shared (specific users list)
  - Public

Rules:

- All opinion responses must belong to a Cluster
- If a user does not have a Cluster yet, the system automatically creates a default one
- access for Shared visibility is controlled by an explicit list of user IDs
- no role-based sharing (for now)

### Cluster management from the opinion edit page

The opinion edit page (`/articles/[slug]/opinion/[id]/edit`) MUST expose four cluster management capabilities to the response author:

1. **Assign**: change which of the author's clusters the response belongs to.
2. **Add**: create a new cluster (title, optional introduction, visibility). When visibility is `Shared`, the form must also let the author select the specific users that get access.
3. **Edit**: rename / change introduction / change visibility of any cluster the author owns. When visibility is `Shared`, the form must also let the author add or remove users from the access list (the chosen list is sent as `accessUserIds` on `PATCH /api/clusters/:id`, which replaces the previous list).
4. **Delete**: delete a cluster the author owns. Constraints:
   - The author MUST own at least one other cluster — otherwise deletion is refused.
   - If the cluster contains any responses, the author MUST pick a target cluster (also owned by them) into which ALL responses in the deleted cluster are moved before the cluster row is deleted. The target cluster id is passed as `?targetClusterId=...` on `DELETE /api/clusters/:id`.
   - The reassign-then-delete flow runs server-side; the `OpinionResponse.cluster` cascade only fires when there are no remaining responses.

The same constraints apply wherever a cluster is deleted (not only this page) and are enforced in the application layer (`deleteOpinionCluster`).

### Reassigning a response to a different cluster

`PATCH /api/opinions/:id` accepts an optional `clusterId` field. When supplied, the server verifies the target cluster is owned by the same user and updates the response's `clusterId`. `content` and `clusterId` are both optional individually, but at least one must be present.

## Responses

- id
- clusterId
- articleId
- savedAtRevisionId
- userId
- published
- content
- createdAt

Rules:

- Opinion responses belong to an **Article**, not to a specific revision. The opinion stays attached to the article as new revisions are approved over time.
- Creating a response requires an existing Article. There is no opinion-on-a-draft flow — if there is no Article yet (the proposed revision has not been approved), there is nothing to opine on.
- `savedAtRevisionId` is a snapshot of `Article.currentRevisionId` at the time of the most recent save. It is **set on create** and **re-stamped on every successful update** (content edit, cluster reassignment, etc.). It is informational only — used by the UI to flag a response as written for a now-superseded revision.
- `published` is a boolean draft gate, default `false` on create. The author flips it to `true` via an explicit publish action and may flip it back to `false` at any time.
- API: `POST /api/opinions` takes `{ articleId, clusterId? }`. The list endpoint `GET /api/articles/:slug/opinions` returns responses for that article (independent of which revision is current), paged by cursor; the sidebar loads more on request. `PATCH /api/opinions/:id` accepts `{ content?, clusterId?, published? }` (at least one required); only the author may PATCH.

Visibility (server-enforced):

- A response with `published = false` is visible **only to its author** (`userId`), regardless of cluster visibility. All other viewers (including cluster owners and Public-cluster visitors) MUST be treated as if the response does not exist (404 / `notFound()`). Applies to every API endpoint and every page that returns or lists responses, including the list endpoint's `where` clause.
- A response with `published = true` follows the existing cluster-visibility rules.

Edit-mode invariant:

- While a response is being edited (i.e., the user is on the editor page `/articles/[slug]/opinion/[id]/edit`), `published` MUST be `false`. The editor uses **auto-save** (debounced ~1.5s after the last keystroke) and every PATCH it issues includes `published: false` alongside the content. The editor also defensively flips `published` to `false` on mount if it arrives published (for direct URL access that bypassed the view-page Edit button), and flushes any pending auto-save on unmount so navigating back to the view page mid-typing does not lose the last edit.
- The view-page **Edit** button: if the response is currently `published` AND the cluster's visibility is NOT `Private`, show a confirmation with the exact text **"כאשר אתה עובר למצב עריכה, הדעה הזו תהיה מוסתרת מהקהילה, עד לאחר שתסיים לערוך, תצא ממצב עריכה, ותאשר פרסום"**. On confirm (or when no confirmation is needed), the client first PATCHes `{ published: false }` and then navigates to the editor page.
- Re-publishing happens only via the view-page **Publish** button (`PATCH { published: true }`). The editor never publishes.

UI policy:

- Owner-only **draft indicator** in the sidebar (`OpinionList` on the article page): each unpublished response card belonging to the current user shows a small yellow badge **"טיוטה — לא פורסם"**. (Non-authors do not see the card at all.)
- Owner-only **draft banner** on the response view page (`/articles/[slug]/opinion/[id]`): when the viewer is the author and the response is unpublished, render a yellow notice above the content explaining that the response is hidden from the community until published.
- "Old revision" indicator (independent of publication): wherever an opinion response is displayed (the sidebar AND the view page), if `response.savedAtRevisionId !== article.currentRevisionId`, render a small muted line beneath the response: **"נכתב עבור מהדורה ישנה"** with the words "מהדורה ישנה" linking to `/revisions/[savedAtRevisionId]`. If `article.currentRevisionId` is unknown to the rendering context (e.g., null), the stale indicator is suppressed.

## Agreements

A user may agree with a response. It is an expression of support only: there is no threshold, and it changes neither the article nor the order of the list.

`OpinionAgreement`: id, responseId, userId, createdAt. One per user per response, deleted with the response.

Rules:

- only a verified user who may see the response can agree with it, and not with their own
- an agreement can be withdrawn at any time while the response is visible to the user, also by a user who is no longer verified
- an agreement belongs to the text it was given to:
  - agreeing sends the `version` of the text on the page; if the response has changed since, it fails with 409 `CONFLICT` and asks to refresh
  - a save that changes the content deletes all the agreements, in the same transaction. Unpublishing, publishing, moving to another cluster, saving the same content and merging topics or sages keep them
  - if the response has agreements, the view-page Edit button also warns: **"שינוי בטקסט ימחק את ההסכמות שהדעה קיבלה."**
- whoever may see the response sees the number of agreements and the names of those who agreed. The sidebar shows only the number
- the author is notified of a new agreement, not of a withdrawn one
- API: `POST /api/opinions/:id/agree` with `{ version? }`, and `DELETE` on the same path to withdraw
