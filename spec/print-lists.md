<!-- Part of the system spec (see "Spec Consistency Rule" in CLAUDE.md). Moved out of CLAUDE.md on 2026-12-22. Read when touching print lists. -->

# 🧾 Print Lists (NEW FEATURE)

Users can create collections of articles for printing.

Fields:

- id
- userId
- settings (JSON)
- createdAt

Configurable settings:

- whether to include "explanation" paragraphs (not implemented: content has no such paragraphs yet, so the form does not offer it)
- whether to include clusters (opinions)
- which articles to include
- ordering of articles: as chosen, by creation, or by last approval
