# Extract to Note (`anp-05-extract-to-note`)

Extract formatted text from your active Amplenote note to the top of another note or directly beneath any chosen header while leaving a dated bidirectional link trail between both notes.

- **Install from Amplenote Plugin Directory:** [Extract to Note Plugin](https://www.amplenote.com/plugins/JRm6xBYBTDYLRx3NzTJ1GBvp)
- **Video Walkthrough:** [Watch on YouTube](https://youtu.be/R9eqXmD8v-E)

**Suggested Icon**: `drive_file_move`

---

## Installation

### Option 1: One-Click Install (Recommended)
Install directly from the official Amplenote Plugin Directory: [Extract to Note Plugin](https://www.amplenote.com/plugins/JRm6xBYBTDYLRx3NzTJ1GBvp).

### Option 2: Manual Installation
1. Create a new note in Amplenote (for example, `Extract to Note Plugin`).
2. At the top of the note, add a two-column metadata table matching the [Settings Table](#settings-table) below.
3. **Add Settings**: No `setting` rows are required (zero configuration needed).
4. Below the table, insert a JavaScript code block (` ```javascript `).
5. Paste the full contents of [build/extract-to-note.compiled.js](build/extract-to-note.compiled.js) into the code block.
6. Open **Account Settings** -> **Plugins** and select the plugin note you created.

---

## Settings Table

The metadata table at the top of your Amplenote plugin note should be structured as follows (`Extract to Note` does not read any `app.settings` keys):

| Field | Value |
| :--- | :--- |
| `name` | Extract to Note |
| `description` | Extract selected formatted text to another note (top of note or under a specific header) with bidirectional dated links. |
| `icon` | drive_file_move |

---

## Usage
Highlight any text in an Amplenote note and open the selection action menu to choose between two `replaceText` options (`<Plugin Name>: Note` and `<Plugin Name>: Header`):

1. **Note** (inserts at the top of the destination note):
   - Select your destination note from the prompt.
   - The formatted block is inserted at the top of that note, and your selection is replaced with a dated link.
2. **Header** (inserts directly beneath a specific header):
   - Step 1: Select the destination note and click **Next**.
   - Step 2: Pick a target header from the destination note's header dropdown (`# Heading`, `## Subheading`, etc.).
   - The extracted block is inserted immediately below that heading without modifying any existing text, tasks, or sub-sections beneath it.

---

## Features
- **Two Extraction Modes**: Short, truncation-safe menu options for extracting to the top of a note (**Note**) or directly beneath a chosen header (**Header**).
- **Non-Destructive Header Insertion**: Reads the destination note via `app.getNoteSections` and `app.getNoteContent`, locates the exact heading line (skipping headings inside code fences, supporting ATX/indented/`===` setext headings, disambiguating duplicate headers), and splices the extracted block directly underneath while preserving all existing content.
- **Clean Timestamp & Link Formatting**: Uses clean `en-US` timestamps in both destination and source notes and falls back to `Untitled Note` when a note has no title. Note titles are escaped for Markdown (`]`, `[`, newlines) so provenance links never break.
- **Formatted Selection Preservation**: Preserves Markdown formatting from `app.context.selectionContent` (with plain-text fallback).
- **Write Integrity, Destination-First**: Every `app.replaceNoteContent` result is checked; a rejected write aborts before touching the source selection. Completed and hidden tasks are preserved on every whole-note rewrite (`includeCompletedTasks` / `includeHiddenTasks`). Both same-note `Note` and same-note `Header` extractions perform a single atomic rewrite, so failures never lose the selection or duplicate content.
- **Duplicate-Extraction Guard**: Re-extracting the same selection into a note already containing that provenance line is skipped with a notice instead of inserting a duplicate block.
- **Graceful Edge-Case Handling**: Exits cleanly on empty/whitespace-only selections, notes without headers, or cancelled prompts (`null`); rejects over-limit writes (100k insert / 200k note) before writing; alerts on API errors without leaking internals.

---

## Configuration
- **Zero configuration**: No `app.settings` keys or environment variables are required.
- Prompt labels, note URL prefix (`https://www.amplenote.com/notes/`), divider (`---`), and date formatting options are centralized in [lib/constants.js](lib/constants.js).

---

## Technical Details

- **Entry Point**: [extract-to-note.js](extract-to-note.js) exports `replaceText: { Note, Header }`.
- **Modular `lib/` Architecture**:
  - [lib/constants.js](lib/constants.js) — Static URL base, prompt schemas, write options, and character limits.
  - [lib/formatting.js](lib/formatting.js) — Pure Markdown/link escaping, timestamp formatting, heading parsing/splicing, duplicate provenance checks, and unique bullet-selection matching.
  - [lib/amplenoteApi.js](lib/amplenoteApi.js) — Validated `try/catch` wrappers around all `app.*` and `app.context.*` calls.
  - [lib/extractToNote.js](lib/extractToNote.js) — `Note` and `Header` workflow orchestrators with same-note atomic rewrites and 3-tier source replacement fallback.
- **Bundling (`esbuild`)**: Compiled via [esbuild.js](../esbuild.js) (`node esbuild.js 05`) into a standalone Amplenote-compatible IIFE at [build/extract-to-note.compiled.js](build/extract-to-note.compiled.js).

---

## Documentation & Reference
- **Architecture & Module Reference**: [CODE_DOCUMENTATION.md](CODE_DOCUMENTATION.md)
- **Design Rationale**: [DESIGN_PHILOSOPHY.md](DESIGN_PHILOSOPHY.md)
- **Security Audit**: [SECURITY.md](SECURITY.md)
- **Test Report**: [test/extract-to-note.test.md](test/extract-to-note.test.md)

---

## Development & Testing

From the repository root:

```powershell
# Run Jest unit tests (5 suites, 95 tests)
$env:NODE_OPTIONS="--experimental-vm-modules"; npx jest "anp-05-extract-to-note/test" --verbose

# Build Amplenote-compatible IIFE bundle
node esbuild.js 05
```

---

## Contributing
1. Keep pure formatting and markdown-splicing helpers in [lib/formatting.js](lib/formatting.js) and `app.*` calls isolated in [lib/amplenoteApi.js](lib/amplenoteApi.js).
2. Run Prettier, ESLint, and the Jest suite before re-bundling with `node esbuild.js 05`.
3. Released under the GNU General Public License v3.0 — see [LICENSE](LICENSE).
