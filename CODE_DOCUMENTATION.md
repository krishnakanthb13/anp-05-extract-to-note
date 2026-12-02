# Code Documentation — Extract to Note Plugin

## Overview
Extract to Note (`anp-05-extract-to-note`) is a modular ES-module Amplenote plugin bundled by `esbuild` into a single Amplenote-compatible IIFE ([build/extract-to-note.compiled.js](build/extract-to-note.compiled.js)). All pure Markdown and timestamp formatting lives in [lib/formatting.js](lib/formatting.js), static strings and prompt configuration live in [lib/constants.js](lib/constants.js), and all `app.*` side effects are isolated inside [lib/amplenoteApi.js](lib/amplenoteApi.js).

---

## Architecture & Flow

```text
extract-to-note.js (replaceText)
        │
        ▼
lib/extractToNote.js (handleExtractToNote)
   ├──► lib/amplenoteApi.js  ──► getSelectionText, findCurrentNote, promptDestinationNote
   ├──► lib/formatting.js    ──► buildNoteLink, formatExtractionDate, buildExtractedContent, buildReplacementText
   └──► lib/amplenoteApi.js  ──► insertNoteContent, replaceSelection, alertUser (on error)
```

---

## Core Modules

### 1. Entry Point ([extract-to-note.js](extract-to-note.js))
Imports `handleExtractToNote` from [lib/extractToNote.js](lib/extractToNote.js) and exports `{ replaceText: handleExtractToNote }` as the Amplenote plugin object.

### 2. Workflow Orchestrator ([lib/extractToNote.js](lib/extractToNote.js))
Exports `handleExtractToNote(app)`:
1. **Selection check**: Reads `getSelectionText(app)`. If empty, returns `null` immediately without querying notes or prompting the user.
2. **Source note lookup**: Calls `findCurrentNote(app)`. If `null`, logs an error, notifies the user via `alertUser(app, ...)`, and returns `null`.
3. **Destination prompt**: Calls `promptDestinationNote(app)`. If the user cancels (`null`), returns `null` gracefully without modifying any notes.
4. **Content assembly**: Captures `extractedAt = new Date()`, builds the source backlink and blockquote block via `buildNoteLink` + `buildExtractedContent`, and builds the dated replacement link via `formatExtractionDate` + `buildReplacementText`.
5. **Apply changes**: Calls `insertNoteContent(app, destinationNote.uuid, extractedContent)` first, then `replaceSelection(app, replacementText)`.
6. **Error handling**: Wraps the full workflow in `try/catch`, logs failures via `console.error`, alerts the user via `alertUser`, and resolves to `null`.

### 3. Amplenote API Wrapper ([lib/amplenoteApi.js](lib/amplenoteApi.js))
Isolates every `app.*` and `app.context.*` call behind input validation and `try/catch`:
- `getSelectionText(app)`: Uses optional chaining (`app?.context?.selectionContent?.toLocaleString() ?? ""`) so missing context never throws.
- `findCurrentNote(app)`: Validates `app?.context?.noteUUID` as a non-empty string before calling `app.findNote({ uuid })`.
- `promptDestinationNote(app)`: Invokes `app.prompt(DESTINATION_PROMPT_TITLE, DESTINATION_PROMPT_OPTIONS)`.
- `insertNoteContent(app, noteUuid, content)`: Validates `noteUuid` (non-empty string) and `content` (string) before calling `app.insertNoteContent({ uuid: noteUuid }, content)`.
- `replaceSelection(app, content)`: Validates `content` (string) before calling `app.context.replaceSelection(content)`.
- `alertUser(app, message)`: Invokes `app.alert(message)` when available and swallows alert errors after logging.

### 4. Formatting Helpers ([lib/formatting.js](lib/formatting.js))
Pure, side-effect-free helpers with boundary validation:
- `buildNoteLink(note)`: Validates `note?.uuid` (non-empty string) and formats `[name](https://www.amplenote.com/notes/<uuid>)` (defaulting non-string names to `""`).
- `formatExtractionDate(date)`: Validates a `Date` instance and formats using `DATE_FORMAT_LOCALE` (`"en-US"`) and `DATE_FORMAT_OPTIONS`, stripping a trailing comma-prefixed 3-letter timezone code (`/,\s\w{3}$/`).
- `buildExtractedContent(srcNoteLink, textWithFormatting, date)`: Wraps the extracted text between `---` horizontal rules with a `> Below Data was Extracted here From: ...` blockquote header.
- `buildReplacementText(destNoteLink, formattedDate)`: Returns `TO: <destNoteLink> and Data was Extracted on *<formattedDate>*.`.

### 5. Constants ([lib/constants.js](lib/constants.js))
Defines `AMPLENOTE_NOTE_URL_BASE`, `HORIZONTAL_RULE`, `DATE_FORMAT_LOCALE`, `DATE_FORMAT_OPTIONS`, `DESTINATION_PROMPT_TITLE`, and `DESTINATION_PROMPT_OPTIONS`.

---

## Build & Testing
- **Bundler**: [esbuild.js](../esbuild.js) (`node esbuild.js 05` / `npm run build -- 05`) → outputs IIFE bundle at [build/extract-to-note.compiled.js](build/extract-to-note.compiled.js).
- **Unit Tests**: 5 Jest suites (40 tests) under [test/](test/) (`constants.test.js`, `formatting.test.js`, `amplenoteApi.test.js`, `extractToNote.test.js`, `extract-to-note.test.js`).
- **Security Audit**: Documented in [SECURITY.md](SECURITY.md).
