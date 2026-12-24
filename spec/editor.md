<!-- Part of the system spec (see "Spec Consistency Rule" in CLAUDE.md). Moved out of CLAUDE.md on 2026-12-22. Read when touching the editor (TipTap) features or tables. -->

# ✍️ Editor Features

While writing content, user can insert:

- Sources using Shift+2 or UI button → two-pane picker (source-list right, range text + word selection left). User picks a start source, optionally an end source (same book, `sourceIndex >= start`), then drags to select a word range in the loaded text. Inserts the `[n]` citation after the selected text, or an abstract entry; the citation's de-dup key is the composite range key.
- Topics using Shift+3 or UI button → combobox, inserts inline or abstract
- References using Shift+4 or UI button → searchable select of articles, inserts link or abstract
- Sages using Shift+5 or UI button → combobox, inserts inline or abstract
- Tables using Shift+6 or UI button → inserts a default 3×3 table with a header row at the cursor

System must support:

- autocomplete / search in floating panels
- creation on-the-fly (topics and sages only), offered whenever no result is exactly the typed text
- sidebar panel showing all current topics / sages / sources / references with delete, and the missing sources by number
- bold, italic, sub-heading, lists and block quotes
- a preview of the text as readers will see it (revisions)
- Wikipedia-style `[n]` footnotes for sources with footer
- Sefaria API tooltip on source hover
- "Missing Source" for uncatalogued references

Images can be added only by the revision's author, so the button is hidden from an Admin or a Senior who proposes a minor change.

The editor of an opinion has the same features, except images, abstract entries and reports of missing sources to the admins.

Every editor and viewer uses the same extension list, `documentExtensions` in `ui/extensions/document.ts`. An extension missing from one of them would silently drop saved nodes.

## Saving

- A draft or an opinion is saved ~1.5s after the last change (`ui/hooks/use-auto-save.ts`), and when leaving the page by a link in the app. Requests never overlap.
- Nothing is saved until the sources list has loaded: without it the snapshot would lose the cited sources.
- Closing the tab with unsaved changes asks first. A link in the app asks only when the changes can't be saved.
- A minor-change request is sent only by its button, so leaving with changes always asks.
- Submitting a draft saves it first.
- After leaving an editor that saved something, the pages kept by the browser are refreshed, so the Back button never returns to an older text.

## Tables

Tables are stored as standard TipTap table nodes inside the content JSON (no separate DB table, no snapshot tracking).

Behavior:
- Insert via toolbar "טבלה" button or Shift+6. Default size: 3 rows × 3 columns, with a header row.
- Columns are resizable by dragging the column edge.
- When the cursor is inside a table, the toolbar exposes a contextual table sub-toolbar with: add row, add column, delete row, delete column, merge/split cells, delete table.
- Tables render right-to-left (Hebrew); cell text alignment defaults to right.
- The read-only `ContentRenderer` registers the same table extensions so saved tables display identically in article view, opinion view, and any other read-only surface.
