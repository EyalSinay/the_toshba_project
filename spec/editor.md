<!-- Part of the system spec (see "Spec Consistency Rule" in CLAUDE.md). Moved out of CLAUDE.md on 2026-12-22. Read when touching the editor (TipTap) features or tables. -->

# ✍️ Editor Features

While writing content, user can insert:

- Sources using Shift+2 or UI button → two-pane picker (source-list right, range text + word selection left). User picks a start source, optionally an end source (same book, `sourceIndex >= start`), then drags to select a word range in the loaded text. Inserts `[n]` citation or abstract; the citation's de-dup key is the composite range key.
- Topics using Shift+3 or UI button → combobox, inserts inline or abstract
- References using Shift+4 or UI button → searchable select of articles, inserts link or abstract
- Sages using Shift+5 or UI button → combobox, inserts inline or abstract
- Tables using Shift+6 or UI button → inserts a default 3×3 table with a header row at the cursor

System must support:

- autocomplete / search in floating panels
- creation on-the-fly (topics and sages only)
- sidebar panel showing all current topics / sages / sources / references with delete
- Wikipedia-style `[n]` footnotes for sources with footer
- Sefaria API tooltip on source hover
- "Missing Source" for uncatalogued references

## Tables

Tables are stored as standard TipTap table nodes inside the content JSON (no separate DB table, no snapshot tracking).

Behavior:
- Insert via toolbar "טבלה" button or Shift+6. Default size: 3 rows × 3 columns, with a header row.
- Columns are resizable by dragging the column edge.
- When the cursor is inside a table, the toolbar exposes a contextual table sub-toolbar with: add row, add column, delete row, delete column, merge/split cells, delete table.
- Tables render right-to-left (Hebrew); cell text alignment defaults to right.
- The read-only `ContentRenderer` registers the same table extensions so saved tables display identically in article view, opinion view, and any other read-only surface.
