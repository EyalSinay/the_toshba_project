<!-- Part of the system spec (see "Spec Consistency Rule" in CLAUDE.md). Moved out of CLAUDE.md on 2026-12-22. Read when adding or changing a page or route. -->

# 🌍 Routing Structure

## Articles

/articles  
/articles/[slug]  
/articles/[slug]/revisions — history of the article's revisions  
/articles/[slug]/revisions/[revisionId] — one of them, compared with the current one  
/articles/[slug]/propose/[revisionId] — a proposed update to the article  
/articles/[slug]/propose/[revisionId]/edit  
/articles/[slug]/opinion/[id]  
/articles/[slug]/opinion/[id]/edit  

## Revisions without an article

/revisions/[revisionId] — redirects to the address under the article when there is one  
/revisions/[revisionId]/edit  

⚠️ NOTE:
- There is NO `/articles/new`
- Creating a revision immediately creates a DB record
- User is redirected to `/revisions/[revisionId]/edit`
- `edit` opens drafts only. `edit?mode=mcr` edits the minor-change request of a Pending revision, or starts one. A revision that can't be edited redirects to its view page.
- Addresses of revisions and their editors are built in `lib/revision-paths.ts`

## Personal

/drafts — own drafts and proposals, and every Pending revision  
/notifications  
/print-lists  
/print-lists/[id]  
/print-lists/[id]/print  
/access-tokens — the computers that may read the site in the user's name  
/cli-login — connects one, opened by `toshba login` (`spec/local-workspace.md`)  

## Users and verification

/users  
/users/[userId]  
/verification/request  
/verification-requests  
/verification-requests/[id]  

## Admin

/admin  
/admin/revisions  
/admin/minor-changes  
/admin/minor-changes/[id]  
/admin/images  
/admin/images/[id]  
/admin/missing-sources  
/admin/topics  
/admin/sages  
/admin/users  

## Access

- `proxy.ts` redirects anonymous visitors from personal, admin and `edit` pages to `/login?callbackUrl=…`. Every page and API route also checks the user itself, against the database; the proxy is only the first redirect.
- `callbackUrl` may only lead to a path of this site.
- Something the viewer may not see is reported as missing (404), not as forbidden.
- `proxy.ts` also sends the Content-Security-Policy: scripts run only with the nonce of the request, so every page is rendered per request. The other security headers are in `next.config.ts`.
