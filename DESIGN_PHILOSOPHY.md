# Design Philosophy — Extract to Note Plugin

## Goal
Make moving selected content out of an active Amplenote note into another note effortless, traceable, and safe—preserving formatting in the destination note while leaving a clear, dated backlink trail in both notes.

---

## Core Ideologies

### 1. Bidirectional Provenance by Default
Extracting text shouldn't break context. Every extraction leaves two complementary breadcrumbs:
- **In the destination note**: A horizontal-ruled blockquote noting the source note link and extraction timestamp directly above the moved content.
- **In the source note**: A concise replacement line (`TO: [Destination](...) and Data was Extracted on *...*.`) so the reader always knows where the content went and when.

### 2. Destination-First Safety
When moving content between notes, writing to the destination must succeed before modifying the source selection:
- `insertNoteContent` executes before `replaceSelection`. If inserting into the destination note fails, the original selection in the source note remains untouched rather than being lost.

### 3. Pure Formatting Core, Isolated `app.*` Boundary
All Markdown and timestamp formatting (`lib/formatting.js`) is deterministic, pure, and free of `app.*` dependencies, while all Amplenote API interactions live exclusively in [lib/amplenoteApi.js](lib/amplenoteApi.js). This separation makes formatting rules easy to unit-test without mocking Amplenote internals.

### 4. Graceful Degradation on Cancel & Edge Cases
In real editor workflows, users frequently trigger a `replaceText` action with nothing selected or dismiss a note picker dialog mid-action:
- Empty selections return `null` immediately before prompting.
- Cancelled prompts (`null` return from `app.prompt`) exit cleanly with no error alerts and no note mutations.
- Missing note handles or API failures are caught, logged, and surfaced via `app.alert` rather than failing silently or crashing with an unhandled `TypeError`.

### 5. Zero-Config Simplicity
The plugin requires no `app.settings` configuration—just select text, pick a destination note, and extract.
