# Extract to Note (`anp-05-extract-to-note`)

Extract formatted text from your active Amplenote note into any chosen destination note while leaving a dated bidirectional link trail between both notes.

---

## Quick Start

### Install in Amplenote (Manual)
1. Create a new note in Amplenote (for example, `Extract to Note Plugin`).
2. At the top of the note, add a two-column metadata table:

   | Field | Value |
   | :--- | :--- |
   | `name` | Extract to Note |
   | `description` | Extract selected formatted text to another note with bidirectional dated links. |

3. Below the table, insert a JavaScript code block (` ```javascript `).
4. Paste the full contents of [build/extract-to-note.compiled.js](build/extract-to-note.compiled.js) into the code block.
5. Open **Account Settings** -> **Plugins** and enable your plugin note.

### Usage
1. Highlight any text in an Amplenote note.
2. Open the selection action menu and run **Extract to Note** (`replaceText`).
3. Search for and pick a destination note in the prompt (`Select the note to transfer the selected Text!`).
4. The plugin appends the extracted content (wrapped in `---` dividers with a source-note blockquote) to the destination note and replaces your original selection with a dated link to the destination note.

---

## Features
- **Formatted Extraction**: Preserves the Markdown formatting of `app.context.selectionContent` when inserting into the destination note.
- **Bidirectional Provenance**:
  - Destination note receives a blockquote attribution linking back to the source note (`> Below Data was Extracted here From: [Source](...) on - *...*.`).
  - Source note selection is replaced with `TO: [Destination](...) and Data was Extracted on *...*.`.
- **Destination-First Safety**: Inserts into the destination note before replacing the source selection so content is never lost if insertion fails.
- **Graceful Edge-Case Handling**: Safely exits on empty selections or cancelled prompts (`null`) and alerts on API errors.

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
# Run Jest unit tests (5 suites, 40 tests)
$env:NODE_OPTIONS="--experimental-vm-modules"; npx jest "anp-05-extract-to-note/test" --verbose

# Build Amplenote-compatible IIFE bundle
node esbuild.js 05
```

---

## Contributing
1. Keep pure formatting helpers in [lib/formatting.js](lib/formatting.js) and `app.*` calls isolated in [lib/amplenoteApi.js](lib/amplenoteApi.js).
2. Run Prettier, ESLint, and the Jest suite before re-bundling with `node esbuild.js 05`.
3. License details are not yet included in this plugin directory (add a `LICENSE` file during release preparation).
