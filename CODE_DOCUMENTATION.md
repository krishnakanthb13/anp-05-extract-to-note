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
Shared helpers (`prepareExtractionContext`, `buildExtractionPayloads`, `applySourceReplacement`) eliminate duplicate setup/formatting across both handlers:
- `applySourceReplacement`: Attempts `app.context.replaceSelection(replacementText)` first. When `replaceSelection` returns `false` or throws (common on multi-block bullet-list selections), reads the source note (`getNoteContent`), uniquely replaces the selected block via `replaceUniqueSelectionInMarkdown` + `replaceNoteContent`, and finally falls back to returning `replacementText` if no unique match is found.
- `handleExtractToNote(app, text)`:
  1. Validates non-empty selection (`getSelectionText(app, text)`) and active source note (`findCurrentNote(app)`).
  2. Prompts for destination note (`promptDestinationNote(app)`), exiting cleanly on `null`.
  3. Builds formatted block + replacement link, inserts at top of destination (`insertNoteContent`), and replaces source selection via `applySourceReplacement`.
- `handleExtractToNoteUnderHeader(app, text)`:
  1. Validates selection and source note, then prompts for destination note with `primaryAction: { label: "Next" }`.
  2. Calls `getNoteSections(app, destinationNote.uuid)` and filters heading sections (`extractHeadingSections`). Alerts and exits if no headers exist.
  3. Builds disambiguated select options (`buildHeaderSelectOptions`) and prompts via `promptHeaderSelection`.
  4. Reads full destination Markdown (`getNoteContent`), splices the extracted block directly beneath the target heading line (`insertContentUnderHeader`), and writes via `replaceNoteContent`—preserving all existing content beneath the header.
  5. Replaces the source selection via `applySourceReplacement` (running before `getNoteContent` when `destinationNote.uuid === sourceNote.uuid` so the active selection range is not invalidated).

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
- `buildNoteLink(note)`: Formats `[name](https://www.amplenote.com/notes/<uuid>)` using `getNoteDisplayName`.
- `formatExtractionDate(date)`: Formats `en-US` date-time strings without timezone offset leaks.
- `buildExtractedContent(srcNoteLink, textWithFormatting, date)`: Wraps extracted text between `---` rules with a cleanly formatted timestamp blockquote.
- `buildReplacementText(destNoteLink, formattedDate)`: Returns `TO: <destNoteLink> and Data was Extracted on *<formattedDate>*.`.
- `extractHeadingSections(sections)`: Filters `app.getNoteSections` results to heading-bearing sections paired with 0-based heading ordinals.
- `buildHeaderSelectOptions(headingEntries)`: Generates `# Heading` select options, adding `(1)`, `(2)` suffixes when duplicate headings share level and text.
- `insertContentUnderHeader(markdown, targetHeading, headingOrdinal, contentToInsert)`: Locates the target heading line (skipping fenced code blocks, stripping trailing HTML comment metadata like `<!-- {"collapsed": true} -->` and inline markdown for matching, and respecting duplicate ordinals) and inserts the extracted block immediately beneath it while preserving all existing lines and CRLF/LF line endings.

### 5. Constants ([lib/constants.js](lib/constants.js))
Defines `AMPLENOTE_NOTE_URL_BASE`, `HORIZONTAL_RULE`, `DATE_FORMAT_LOCALE`, `DATE_FORMAT_OPTIONS`, `UNTITLED_NOTE_NAME`, `DESTINATION_PROMPT_TITLE`, `DESTINATION_PROMPT_OPTIONS`, `HEADER_DESTINATION_PROMPT_TITLE`, `HEADER_DESTINATION_PROMPT_OPTIONS`, and `HEADER_SELECT_INPUT_LABEL`.

---

## Build & Testing
- **Bundler**: [esbuild.js](../esbuild.js) (`node esbuild.js 05` / `npm run build -- 05`) → outputs IIFE bundle at [build/extract-to-note.compiled.js](build/extract-to-note.compiled.js).
- **Unit Tests**: 5 Jest suites (69 tests) under [test/](test/).
- **Security Audit**: Documented in [SECURITY.md](SECURITY.md).
