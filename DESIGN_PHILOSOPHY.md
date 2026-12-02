# Design Philosophy — Extract to Note Plugin

## Goal
Make moving selected content out of an active Amplenote note into either the top of another note or directly beneath a specific header effortless, traceable, and non-destructive—preserving formatting and existing section content while leaving a dated backlink trail in both notes.

---

## Core Ideologies

### 1. Bidirectional Provenance by Default
Extracting text shouldn't break context. Every extraction leaves two complementary breadcrumbs:
- **In the destination note**: A horizontal-ruled blockquote noting the source note link and clean extraction timestamp directly above the moved content.
- **In the source note**: A concise replacement line (`TO: [Destination](...) and Data was Extracted on *...*.`) so the reader always knows where the content went and when.

### 2. Non-Destructive Header Targeting
Amplenote's `app.insertNoteContent` only inserts at the top or bottom of a note, while `app.replaceNoteContent(..., { section })` overwrites the entire section body (and `getNoteSections` treats `---` horizontal rules as section boundaries). To paste extracted text immediately below a chosen header **without altering any existing text, tasks, or horizontal rules beneath it**, the plugin:
1. Lists heading sections via `app.getNoteSections` for the two-step picker.
2. Reads the full note via `app.getNoteContent` and splices the extracted block directly beneath the matched heading line, leaving every subsequent line untouched.

### 3. Destination-First Safety (with Same-Note & Selection-Fallback Awareness)
For cross-note extractions, writing to the destination always runs before replacing the source selection—so if writing fails, no source content is lost. Every `app.replaceNoteContent` result is checked; a `false` result aborts before the source selection is mutated, preventing an orphaned "TO: …" link pointing at a note that never received the content. If `app.context.replaceSelection` returns `false` or loses selection context (for example, on multi-item bullet-list selections or after prompts), `applySourceReplacement` falls back to updating the unique selected block in the source note via `replaceNoteContent` (preserving nested list indentation when applicable), and finally falls back to returning `replacementText` to Amplenote's `replaceText` host if the selection cannot be matched uniquely.

When extracting within the **same** note — to the top (**Note** mode) or under a header (**Header** mode) — there is exactly **one atomic rewrite**: the plugin reads the note once, replaces the selection *inside the note text* (rather than via the editor), prepends the block (`prependExtractedContent`) or splices it under the header (`insertContentUnderHeader`), and writes once. Nothing is mutated until the new markdown has been computed, so a failure never leaves the selection destroyed, and there is no stale re-read.

Crucially, same-note mode never calls `insertNoteContent` on the source note: inserting the block first would leave the selected text present **twice** (in the block and as the original selection), so the selection fallback could no longer match uniquely and would silently fail. Rewriting the note text in one pass avoids that duplication entirely.

### 3a. Task-Preserving Writes
Because header insertion rewrites the whole note, every `replaceNoteContent` call passes `{ includeCompletedTasks: true, includeHiddenTasks: true }` (`NOTE_WRITE_OPTIONS`) so completed and hidden tasks are never silently dropped when a note is round-tripped through `getNoteContent` → `replaceNoteContent`.

### 4. Pure Core, Isolated `app.*` Boundary
All Markdown, timestamp formatting, and heading-splicing logic (`lib/formatting.js`) is deterministic, pure, and free of `app.*` dependencies, while all Amplenote API interactions live exclusively in [lib/amplenoteApi.js](lib/amplenoteApi.js).

### 5. Concise Menu Labels for Amplenote UI
Amplenote prefixes `replaceText` sub-actions with the plugin's note name (e.g., `Extract to a note 2.0: ...`) and truncates long labels in the selection menu. Keeping the option keys short (`Note` and `Header`) ensures both actions remain clearly distinguishable in the menu.

### 6. Graceful Degradation on Cancel & Edge Cases
- Empty **and whitespace-only** selections return `null` immediately before prompting.
- Notes without headers alert clearly and exit without mutating content.
- Cancelled note or header prompts (`null` return from `app.prompt`) exit cleanly with no error alerts and no note mutations.
- Missing note handles or API failures are caught, logged, and surfaced via a stable user-facing message (raw error internals are not leaked).
- Extractions exceeding Amplenote's write limits (100k insert / 200k note) are rejected before any note is touched.
- A header that cannot be located in the raw markdown aborts cleanly — in same-note mode, before any mutation.

### 7. Idempotent by Content, Not Just Source
Re-running an extraction must not silently duplicate content. The duplicate guard keys on the extraction's provenance **signature** (source link, timestamp-independent) **and** the selected body text. This means the exact same selection is skipped with a notice, while a *different* selection taken from the same source note into the same destination is still inserted — "same note, different context" is not mistaken for a duplicate.
