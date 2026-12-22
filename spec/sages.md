<!-- Part of the system spec (see "Spec Consistency Rule" in CLAUDE.md). Moved out of CLAUDE.md on 2026-12-22. Read when touching sages. -->

## Sages

Represents named authorities.

Fields:

- id
- text (unique)

Trigger: UI button or Shift+5. Floating combobox (editable dropdown).

Behavior:
- Same insert/delete/snapshot behavior as Topics
- **Abstract support:** separate button adds sage to sagesSnapshot without inserting into body (same as Topics)
- **Sidebar panel:** same as Topics

Management:
- Moderation interface for **merging** sages (same roles as Topics: Admin, Senior, Moderator)

Rules:
- text must be unique
- no normalization required (case-sensitive, no Hebrew normalization)
