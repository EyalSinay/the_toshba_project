<!-- Part of the system spec (see "Spec Consistency Rule" in CLAUDE.md). Moved out of CLAUDE.md on 2026-12-22. Read when adding or changing a page or route. -->

# 🌍 Routing Structure

## Articles

/articles  
/articles/[slug]  
/articles/[slug]/propose  

## Revisions

/articles/[slug]/revisions/[revisionId]  
/articles/[slug]/revisions/[revisionId]/edit  

Fallback (IMPORTANT):
/revisions/[revisionId]

⚠️ NOTE:
- There is NO `/articles/new`
- Creating a revision immediately creates a DB record
- User is redirected to `/revisions/[revisionId]/edit`

## Verification

/verification  
/verification/request  
/verification/requests  

## Users

/users/[userId]

## Notifications

/notifications

## Admin

/admin  
/admin/revisions  
/admin/revisions/[revisionId]  
/admin/minor-changes  
/admin/minor-changes/[id]  
/admin/images  
/admin/images/[id]  
/admin/users  
