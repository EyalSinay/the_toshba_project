<!-- Part of the system spec (see "Spec Consistency Rule" in CLAUDE.md). Moved out of CLAUDE.md on 2026-12-22. Read when touching users, role assignment, or verification. -->

# 👤 Users

States:

- PendingVerification
- VerifiedUser

Roles (hierarchical — each higher role inherits all permissions of the roles below it):

- Admin (highest)
- Senior
- Moderator
- User (default)

### Role Assignment:
- The first Admin is the owner of the address in the `ADMIN_EMAIL` environment variable. Signing in with Google makes them a verified Admin when Google confirmed that address **and the system has no Admin**. Once there is an Admin, the variable has no effect, so a demoted Admin does not regain the role by signing in
  - the change is recorded in the audit log as `FIRST_ADMIN_GRANTED`, with the user as the actor, and creates no UserVerification
  - the address itself appears only in the environment, never in the code or the docs: the repository is public
- Only Admin can assign or change user roles (grant, promote, or demote any role — including other Admins)
- No other role has role-management capability
- A role is given only to a verified user, and Admins cannot change their own role or verification

### Accounts:
- Email addresses are compared without regard to letter case
- Google is the only way to sign in (current phase). There are no passwords and no registration page: the first sign-in creates the account
- The displayed name is the one Google gave when the account was created. There is no way to change it yet
- Google sign-in requires an address that Google has verified. If an account with this address exists, it is linked to Google
- Role and status are read from the database on every request, never from the session token
- Email addresses are shown to signed-in users only

---

# 🔐 Verification System

## VerificationRequest

- id
- requestingUserId
- requestedVerifierId
- message
- status
- createdAt

## UserVerification

- id
- verifiedUserId
- verifiedByUserId
- createdAt

Rules:

- only verified users may verify through the request flow
- a user may have one Pending request at a time
- a request is visible to its requester, to the requested verifier, and to Admin and Senior
- user becomes verified after approval
- all actions must be recorded
- Admin and Senior may also verify a Pending user directly from the admin users page, without an existing VerificationRequest. When done this way:
  - the acting Admin/Senior is recorded as `verifiedByUserId` on the new UserVerification
  - if the target user already has a Pending VerificationRequest, it is auto-closed as `Approved` so no dangling request remains
  - the action is recorded in the audit log as `VERIFICATION_GRANTED_BY_ADMIN`
  - UI policy on the requester's own profile (`/users/[userId]`): a request whose status is `Approved` but whose `requestedVerifierId` does NOT match the user's `UserVerification.verifiedByUserId` MUST be displayed as "אומת על ידי המערכת" — not as "אושר", to avoid implying the requested verifier approved it
- Admin and Senior may also revoke verification of a verified user directly from the admin users page. Constraints:
  - only verified users whose role is `User` may have their verification revoked — Moderators, Seniors, and Admins cannot have their verification revoked (their role must be demoted to `User` first)
  - the user's status flips back to `PendingVerification`
  - historical UserVerification records are preserved (not deleted) for audit purposes
  - the action is recorded in the audit log as `VERIFICATION_REVOKED_BY_ADMIN`
  - UI policy on the user's profile (`/users/[userId]`): historical UserVerification records MUST NOT be displayed when the user's current status is `PendingVerification` (e.g., after a revocation). The "אומת על ידי X" line and any derived UI cues (such as the admin-closed request label) are gated on the user's current status, not on the existence of UserVerification records. Likewise, in the "בקשות אימות שלי" list on the user's own profile, requests with status `Approved` MUST be hidden when the user's current status is `PendingVerification` — only `Pending` and `Rejected` requests are shown in that case (since a previously-approved verification has been undone).
- each verified user record must store verifiedByUserId
