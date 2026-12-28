<!-- Part of the system spec (see "Spec Consistency Rule" in CLAUDE.md). Moved out of CLAUDE.md on 2026-12-22. Read when adding an action that must be audited or must notify a user. -->

# 🧾 Audit Logging

The system MUST write audit logs for:

- approvals
- rejections
- edits
- verification actions
- role changes, including the appointment of the first Admin

## AuditLog Entity

- id
- action
- entityType
- entityId
- userId
- metadata (JSON)
- createdAt

---

# 🔔 Notification System

## Notification Entity

- id
- userId (recipient)
- type
- entityType
- entityId
- message
- read (boolean)
- createdAt

## Triggers

Notifications are created for:

- revision approval
- revision rejection (including Senior rejection with note)
- new agreements on user's revision
- new agreements on user's opinion (type `OPINION_AGREEMENT_RECEIVED`, `entityType: 'OpinionResponse'`). Withdrawing one does NOT generate a notification
- verification request status changes
- role changes (any promotion or demotion)
- being added to a Shared opinion `Cluster`'s access list (one notification per newly-added user, type `CLUSTER_SHARED`, `entityType: 'OpinionCluster'`). Removing a user from the access list does NOT generate a notification. Existing users in the list when the access list is re-saved are not re-notified.
- any other relevant user-impacting event

An action, its audit log and its notifications are written in one transaction.

## Where a notification leads

By `entityType`: `ArticleRevision` → the revision, `VerificationRequest` → the request, `User` → the profile. Others have no link. A decision on an image or on a minor change notifies about the **revision**, because the pages of the image and of the request are for reviewers only.
