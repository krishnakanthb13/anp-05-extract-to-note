# Release Notes: Extract to Note Plugin

## v0.0.18 (2026-12-02)

**Header-Targeted Extraction, Bullet-List Fallback, Atomic Same-Note Writes & Open-Source Release Prep**

### 🚀 New Features
- **Header-Targeted Extraction (`replaceText.Header`)**: Choose a destination note (`Next`), pick any heading from `app.getNoteSections` via a level-prefixed dropdown (with duplicate disambiguation), and splice the extracted block directly beneath that heading without altering existing paragraphs, tasks, or horizontal rules underneath.
- **Two Concise Selection Actions (`Note` & `Header`)**: Split `replaceText` into `{ Note, Header }` so Amplenote's prefixed selection menu displays both actions cleanly without truncation.
- **Duplicate-Extraction Guard**: Skips re-inserting an identical selection (keyed on provenance signature and extracted body text) with an alert instead of creating duplicate blocks, while still allowing different selections from the same source note.

### ⚡ Improvements
- **Modular Pure-Core Architecture**: Extracted the original monolith into focused ES modules ([lib/constants.js](lib/constants.js), [lib/formatting.js](lib/formatting.js), [lib/amplenoteApi.js](lib/amplenoteApi.js), [lib/extractToNote.js](lib/extractToNote.js)) and a slim entry point ([extract-to-note.js](extract-to-note.js)), bundled via `esbuild` into [build/extract-to-note.compiled.js](build/extract-to-note.compiled.js).
- **3-Tier Bullet-List Source Replacement**: Falls back from `app.context.replaceSelection` to a unique Markdown block match (`replaceUniqueSelectionInMarkdown`, handling `*`/`-`/`+` bullet normalization and relative nested indentation) and `replaceNoteContent`, then to `replaceText`'s return value if needed.
- **Task-Preserving & Limit-Checked Writes**: Passes `{ includeCompletedTasks: true, includeHiddenTasks: true }` (`NOTE_WRITE_OPTIONS`) on all whole-note rewrites and validates Amplenote's 100k/200k character limits before writing.
- **Markdown-Safe Heading & Link Parsing**: Supports ATX, indented ATX, and `===` setext headings outside fenced code blocks; escapes `[`, `]`, `\`, and newlines in note titles; falls back to `"Untitled Note"` when untitled.

### 🐛 Bug Fixes
- **Write-Result Verification**: Checks the boolean returned by `app.replaceNoteContent` and aborts before mutating the source selection if a write is rejected.
- **Atomic Same-Note Rewrites**: Both `Note` and `Header` modes perform a single read-modify-write pass when source and destination are the same note, preventing selection loss, stale re-reads, and duplicate selection matches.
- **Clean Timestamp Formatting**: Removed `timeZoneName: "short"` and the dead timezone-stripping regex, and used the formatted timestamp consistently in both source and destination notes.
- **Input & Prompt Guards**: Rejects empty/whitespace-only selections before prompting, handles cancelled (`null`) note/header prompts gracefully, and enforces strict `/^\d+$/` parsing on header ordinals.

### 📚 Documentation
- **Complete Plugin Docs**: Added/updated [README.md](README.md), [CODE_DOCUMENTATION.md](CODE_DOCUMENTATION.md), [DESIGN_PHILOSOPHY.md](DESIGN_PHILOSOPHY.md), [SECURITY.md](SECURITY.md), [ds.md](ds.md), and [LICENSE](LICENSE) (GNU GPL v3).
- **Walkthrough & Directory Links**: Published [YouTube Walkthrough](https://youtu.be/R9eqXmD8v-E) and [Amplenote Plugin Directory](https://www.amplenote.com/plugins/JRm6xBYBTDYLRx3NzTJ1GBvp) listing.

### 🏗️ Infrastructure & Maintenance
- **Comprehensive Test Suite**: Added 5 Jest suites (95 unit & regression tests, 100% passing) plus `.log`, `.txt`, and `.md` test reports under [test/](test/).
- **Code Quality & Security**: Verified Prettier, ESLint (0 issues), `npm audit` (0 vulnerabilities), and a clean 9-check security audit in [SECURITY.md](SECURITY.md).
