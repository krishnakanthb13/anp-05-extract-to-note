# Code Documentation — Extract to Note Plugin

## Overview
Extract to Note (`anp-05-extract-to-note`) is a modular ES-module Amplenote plugin bundled by `esbuild` into a single Amplenote-compatible IIFE ([build/extract-to-note.compiled.js](build/extract-to-note.compiled.js)). All pure Markdown, timestamp, and header-splicing logic lives in [lib/formatting.js](lib/formatting.js), static strings and prompt configurations live in [lib/constants.js](lib/constants.js), and all `app.*` side effects are isolated inside [lib/amplenoteApi.js](lib/amplenoteApi.js).

---

## Architecture & Flow

```text
extract-to-note.js
  ├── replaceText.Note   ──► handleExtractToNote
  └── replaceText.Header ► handleExtractToNoteUnderHeader
                                 │
                                 ▼
                    lib/amplenoteApi.js & lib/formatting.js
```

---

## Core Modules

### 1. Entry Point ([extract-to-note.js](extract-to-note.js))
Imports `handleExtractToNote` and `handleExtractToNoteUnderHeader` from [lib/extractToNote.js](lib/extractToNote.js) and exports concise action keys so Amplenote's prefixed selection menu does not truncate them:
- `replaceText.Note`
- `replaceText.Header`

### 2. Workflow Orchestrator ([lib/extractToNote.js](lib/extractToNote.js))
Shared helpers (`prepareExtractionContext`, `buildExtractionPayloads`, `applySourceReplacement`, `assertWithinContentLimit`) eliminate duplicate setup/formatting across both handlers:
- `prepareExtractionContext`: Reads the selection and requires it to be non-empty **after trimming** (whitespace-only selections exit before any prompt).
- `applySourceReplacement`: Attempts `app.context.replaceSelection(replacementText)` first. When `replaceSelection` returns `false` or throws (common on multi-block bullet-list selections), reads the source note (`getNoteContent`), uniquely replaces the selected block via `replaceUniqueSelectionInMarkdown` + `replaceNoteContent` (passing `NOTE_WRITE_OPTIONS`), and returns `{ handled, replacementText }`. It checks the `replaceNoteContent` boolean before reporting success, so a rejected fallback write never yields a false "handled" result.
- `assertWithinContentLimit`: Rejects writes exceeding `MAX_NOTE_CONTENT_LENGTH` (100k, `insertNoteContent`) or `MAX_NOTE_MARKDOWN_LENGTH` (200k, `replaceNoteContent`) before touching a note.
- `handleExtractToNote(app, text)`:
  1. Validates non-empty selection and active source note.
  2. Prompts for destination note, exiting cleanly on `null`.
  3. Builds formatted block + replacement link; rejects over-limit content; skips if an identical extraction already exists (`containsProvenanceLine`) in the destination.
  4. **Same-note**: performs a single atomic rewrite — replaces the selection inside the note text (`replaceUniqueSelectionInMarkdown`), prepends the extracted block (`prependExtractedContent`), and writes once. It never calls `insertNoteContent` on the source note, since that would duplicate the selected text (block + original) and defeat the fallback's unique match.
  5. **Cross-note (destination-first)**: inserts at the top of the destination (`insertNoteContent`), then replaces the source selection via `applySourceReplacement`, returning its `replacementText` fallback when the editor replacement is unavailable.
- `handleExtractToNoteUnderHeader(app, text)`:
  1. Validates selection and source note, then prompts for destination note with `primaryAction: { label: "Next" }`.
  2. Calls `getNoteSections` and filters heading sections (`extractHeadingSections`). Alerts and exits if no headers exist.
  3. Builds disambiguated select options (`buildHeaderSelectOptions`) and prompts via `promptHeaderSelection`.
  4. Skips if the identical extraction is already present (`containsProvenanceLine` keyed by provenance signature **and** the selected body).
  5. **Same-note**: performs a single atomic rewrite — replaces the selection inside the note text (`replaceUniqueSelectionInMarkdown`), splices under the header (`insertContentUnderHeader`), and writes once. Nothing is mutated until the splice is computed, so a failure never loses the selection.
  6. **Cross-note**: computes the splice on the freshly read destination markdown *before* any mutation, writes via `replaceNoteContent` (with `NOTE_WRITE_OPTIONS`), checks the write result, and only then replaces the source selection. A rejected write leaves the source untouched.

### 3. Amplenote API Wrapper ([lib/amplenoteApi.js](lib/amplenoteApi.js))
Isolates every `app.*` and `app.context.*` call behind input validation, array/null prompt normalization, and `try/catch`:
- `getSelectionText(app, fallbackText)`
- `findCurrentNote(app)`
- `promptDestinationNote(app, title, options)`
- `promptHeaderSelection(app, noteName, headerOptions)`
- `getNoteSections(app, noteUuid)`
- `getNoteContent(app, noteUuid)`
- `insertNoteContent(app, noteUuid, content)`
- `replaceNoteContent(app, noteUuid, content, options)`
- `replaceSelection(app, content)`
- `alertUser(app, message)`

### 4. Formatting & Header Splicing Helpers ([lib/formatting.js](lib/formatting.js))
Pure, side-effect-free helpers with boundary validation:
- `getNoteDisplayName(name)`: Returns non-empty note titles or `"Untitled Note"`.
- `buildNoteLink(note)`: Formats `[name](https://www.amplenote.com/notes/<uuid>)` using `getNoteDisplayName`, escaping `\`, `[`, `]` and flattening newlines in the title so the link stays valid.
- `formatExtractionDate(date)`: Formats `en-US` date-time strings (no `timeZoneName`, so no timezone suffix is emitted).
- `buildExtractedContent(srcNoteLink, textWithFormatting, date)`: Wraps extracted text between `---` rules with a cleanly formatted timestamp blockquote.
- `buildReplacementText(destNoteLink, formattedDate)`: Returns `TO: <destNoteLink> and Data was Extracted on *<formattedDate>*.`.
- `extractHeadingSections(sections)`: Filters `app.getNoteSections` results to heading-bearing sections paired with 0-based heading ordinals.
- `buildHeaderSelectOptions(headingEntries)`: Generates `# Heading` select options, adding `(1)`, `(2)` suffixes when duplicate headings share level and text (level is clamped identically in both passes).
- `extractProvenanceLine(block)` / `containsProvenanceLine(markdown, line, bodyText?)`: Extract the attribution line and detect an already-inserted extraction. Duplicate detection ignores the timestamp but **requires the body text** to match, so a different selection from the same source note is not blocked.
- `prependExtractedContent(markdown, block)`: Pure equivalent of `insertNoteContent` "at the top", used for same-note atomic rewrites. Preserves the note's line endings.
- `insertContentUnderHeader(markdown, targetHeading, headingOrdinal, contentToInsert)`: Locates the target heading line (skipping fenced code blocks, stripping trailing HTML comment metadata and inline markdown for matching, respecting duplicate ordinals, supporting ATX / indented ATX / `===` setext headings) and inserts the extracted block immediately beneath it while preserving all existing lines and CRLF/CR/LF line endings (`detectLineEnding`).
- `replaceUniqueSelectionInMarkdown(markdown, selectedText, replacementText)`: Uniquely replaces a selection; aborts on multiple matches or indentation mismatch, and refuses to match text that only appears inside fenced code blocks (`buildCodeFenceMask`).

### 5. Constants ([lib/constants.js](lib/constants.js))
Defines `AMPLENOTE_NOTE_URL_BASE`, `HORIZONTAL_RULE`, `DATE_FORMAT_LOCALE`, `DATE_FORMAT_OPTIONS`, `UNTITLED_NOTE_NAME`, `MAX_NOTE_CONTENT_LENGTH` (100k), `MAX_NOTE_MARKDOWN_LENGTH` (200k), `NOTE_WRITE_OPTIONS` (`includeCompletedTasks`/`includeHiddenTasks`), `DESTINATION_PROMPT_TITLE`, `DESTINATION_PROMPT_OPTIONS`, `HEADER_DESTINATION_PROMPT_TITLE`, `HEADER_DESTINATION_PROMPT_OPTIONS`, and `HEADER_SELECT_INPUT_LABEL`.

---

## Build & Testing
- **Bundler**: [esbuild.js](../esbuild.js) (`node esbuild.js 05` / `npm run build -- 05`) → outputs IIFE bundle at [build/extract-to-note.compiled.js](build/extract-to-note.compiled.js).
- **Unit Tests**: 5 Jest suites (95 tests) under [test/](test/).
- **Security Audit**: Documented in [SECURITY.md](SECURITY.md).
