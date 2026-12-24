<!-- Part of the system spec (see "Spec Consistency Rule" in CLAUDE.md). Moved out of CLAUDE.md on 2026-12-22. Read when touching internal links/references or topics. -->

## References (Internal Links)

References are inline links to other articles. No dedicated database table.

Trigger: UI button or Shift+4. A floating panel opens showing a searchable select of existing article titles.

Behavior:
- If text is selected: that text becomes the link label, href = selected article URL
- If no text selected: article title inserted as label at cursor
- Links are always editable (label and target article)
- Stored as part of TipTap content JSON (no separate table)
- On insert: added to referencesSnapshot. On delete: removed from snapshot
- **Abstract support:** separate button adds reference to referencesSnapshot without inserting a link into the body
- **Sidebar panel:** always visible next to editor, shows all current references with delete option. Deleting non-abstract reference also removes its link nodes from body

---

## Topics

DB table with unique entries. Users can select existing or create new topics.

Fields:

- id
- text (unique)

Trigger: UI button or Shift+3. Floating combobox (editable dropdown).

Behavior:
- On submit: inserted at cursor. If text selected, replaced
- On insert: added to topicsSnapshot. On delete: removed from snapshot
- **Abstract support:** separate button adds topic to snapshot without inserting into body
- **Sidebar panel:** always visible next to editor, shows all current topics with delete option. Deleting non-abstract topic also removes it from body

Management:
- Moderation interface for **merging** topics (available to Admin, Senior, Moderator): deleted entry removed from table, all snapshots, revision texts, opinions and Pending minor-change requests referencing its ID updated to surviving ID, in one transaction

Rules:
- text must be unique
- no normalization required (case-sensitive, no Hebrew normalization)
