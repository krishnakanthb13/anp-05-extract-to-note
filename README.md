# Extract to Note (`anp-05-extract-to-note`)

Extract formatted text from your active Amplenote note to the top of another note or directly beneath any chosen header while leaving a dated bidirectional link trail between both notes.

---

## Quick Start

### Install in Amplenote (Manual)
1. Create a new note in Amplenote (for example, `Extract to Note Plugin`).
2. At the top of the note, add a two-column metadata table:

   | Field | Value |
   | :--- | :--- |
   | `name` | Extract to Note |
   | `description` | Extract selected formatted text to another note (top of note or under a specific header) with bidirectional dated links. |

3. Below the table, insert a JavaScript code block (` ```javascript `).
4. Paste the full contents of [build/extract-to-note.compiled.js](build/extract-to-note.compiled.js) into the code block.
5. Open **Account Settings** -> **Plugins** and enable your plugin note.

### Usage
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
- **Non-Destructive Header Insertion**: Reads the destination note via `app.getNoteSections` and `app.getNoteContent`, locates the exact heading line (ignoring headings inside code fences and disambiguating duplicate headers), and splices the extracted block directly underneath while preserving all existing content.
- **Clean Timestamp & Link Formatting**: Uses clean `en-US` timestamps in both destination and source notes (no raw `Date.toString()` or timezone suffix leaks) and falls back to `Untitled Note` when a note has no title.
- **Formatted Selection Preservation**: Preserves Markdown formatting from `app.context.selectionContent` (with plain-text fallback).
- **Destination-First Safety**: Writes to the destination note before replacing the source selection (or replaces selection first when targeting a header in the same note so the selection range stays intact).
- **Graceful Edge-Case Handling**: Exits cleanly on empty selections, notes without headers, or cancelled prompts (`null`) and alerts on API errors.

---

## Configuration
- **Zero configuration**: No `app.settings` keys or environment variables are required.
- Prompt labels, note URL prefix (`https://www.amplenote.com/notes/`), divider (`---`), and date formatting options are centralized in [lib/constants.js](lib/constants.js).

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
# Run Jest unit tests (5 suites, 69 tests)
$env:NODE_OPTIONS="--experimental-vm-modules"; npx jest "anp-05-extract-to-note/test" --verbose

# Build Amplenote-compatible IIFE bundle
node esbuild.js 05
```

---

## Contributing
1. Keep pure formatting and markdown-splicing helpers in [lib/formatting.js](lib/formatting.js) and `app.*` calls isolated in [lib/amplenoteApi.js](lib/amplenoteApi.js).
2. Run Prettier, ESLint, and the Jest suite before re-bundling with `node esbuild.js 05`.
3. License details are not yet included in this plugin directory (add a `LICENSE` file during release preparation).
