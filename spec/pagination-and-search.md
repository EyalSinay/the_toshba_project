<!-- Part of the system spec (see "Spec Consistency Rule" in CLAUDE.md). Moved out of CLAUDE.md on 2026-12-22. Read when adding a list, pagination, filtering or search. -->

# 📄 Pagination & Search

## Pagination

- Use cursor-based pagination (preferred) or limit+offset
- When filters/sort change → reset to page 1
- UI will use infinite scrolling (not numbered pages)

## Search

- Full search and filtering must be supported across all relevant fields
- Articles searchable by title and content
- Users searchable by name/email
- `%`, `_` and `\` in a search are ordinary characters
