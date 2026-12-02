# Security Audit — anp-05-extract-to-note
**Date**: 2026-12-02 (Post Audit Fixes: BUG-01..04, EDGE-01..06, IMP-01..08)
**Auditor**: Agent

## Summary
| Severity | Count |
|----------|-------|
| 🔴 Critical | 0 |
| 🟡 Warning | 0 |
| 🟢 Passed | 9 |

## Findings

### 🔴 Critical
- None found.

### 🟡 Warning
- None found.

### 🟢 Passed
- **Secrets Detection**: No hardcoded API keys, tokens, passwords, secrets, or credential literals found in `extract-to-note.js`, `lib/*.js`, `test/*.js`, or `build/extract-to-note.compiled.js` (the `key` variable in `buildHeaderSelectOptions` is a Map lookup key `${level}:${text}`).
- **Code Execution**: No `eval()`, `new Function()`, or dynamic code execution patterns found.
- **DOM / HTML XSS**: No `innerHTML`, `outerHTML`, `document.write()`, `insertAdjacentHTML()`, or HTML template builders found; all output is Markdown passed to `app.insertNoteContent`, `app.replaceNoteContent`, and `app.context.replaceSelection`.
- **Markdown Link Injection**: `buildNoteLink` escapes `\`, `[`, and `]` in note titles and flattens newlines, so a note named e.g. `Roadmap [Q3]` cannot break the provenance link or inject a second link target.
- **Network & URL Hygiene**: No outbound `fetch()` calls or insecure `http://` URLs; only the static `https://www.amplenote.com/notes/` URL base is used.
- **Input & Error Handling**: `noteUuid`, `note`, `Date`, `selectedOrdinal` (strict `/^\d+$/` parsing), `app.context.replaceSelection` availability, and string arguments are validated at module boundaries; `app.*` calls are wrapped in `try/catch`; whitespace-only selections are rejected before any prompt.
- **Write Integrity**: Every `app.replaceNoteContent` result is checked; a `false` result aborts before the source selection is mutated, preventing orphaned provenance links. Writes pass `{ includeCompletedTasks: true, includeHiddenTasks: true }` so completed/hidden tasks survive whole-note rewrites. Extractions exceeding `MAX_NOTE_CONTENT_LENGTH` (100k) / `MAX_NOTE_MARKDOWN_LENGTH` (200k) are rejected before writing.
- **Ambiguity & Same-Note Mutation Guards**: `replaceUniqueSelectionInMarkdown` aborts (`replaced: false`) whenever a selection matches more than once, mismatches relative list indentation, or only occurs inside fenced code blocks; same-note header extraction performs a single atomic rewrite computed before any mutation, so it cannot lose the selection or re-read stale content.
- **Dependency Analysis**: `npm audit` reported 0 vulnerabilities (`critical: 0, high: 0, moderate: 0, low: 0, info: 0`); the plugin imports zero external runtime npm packages.
