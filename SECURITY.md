# Security Audit — anp-05-extract-to-note
**Date**: 2026-12-02 (Post Header-Targeting & Bullet-Fallback Refactor)
**Auditor**: Agent

## Summary
| Severity | Count |
|----------|-------|
| 🔴 Critical | 0 |
| 🟡 Warning | 0 |
| 🟢 Passed | 7 |

## Findings

### 🔴 Critical
- None found.

### 🟡 Warning
- None found.

### 🟢 Passed
- **Secrets Detection**: No hardcoded API keys, tokens, passwords, secrets, or credential literals found in `extract-to-note.js`, `lib/*.js`, `test/*.js`, or `build/extract-to-note.compiled.js` (the `key` variable in `buildHeaderSelectOptions` is a Map lookup key `${level}:${text}`).
- **Code Execution**: No `eval()`, `new Function()`, or dynamic code execution patterns found.
- **DOM / HTML XSS**: No `innerHTML`, `outerHTML`, `document.write()`, `insertAdjacentHTML()`, or HTML template builders found; all output is Markdown passed to `app.insertNoteContent`, `app.replaceNoteContent`, and `app.context.replaceSelection`.
- **Network & URL Hygiene**: No outbound `fetch()` calls or insecure `http://` URLs; only the static `https://www.amplenote.com/notes/` URL base is used.
- **Input & Error Handling**: `noteUuid`, `note`, `Date`, `selectedOrdinal` (strict `/^\d+$/` parsing), `app.context.replaceSelection` availability, and string arguments are validated at module boundaries, and `app.*` calls are wrapped in `try/catch`.
- **Ambiguity & Same-Note Mutation Guards**: `replaceUniqueSelectionInMarkdown` aborts (`replaced: false`) whenever a selection matches more than once or mismatches relative list indentation; `handleExtractToNoteUnderHeader` verifies `getNoteContent` readability before mutating same-note selections.
- **Dependency Analysis**: `npm audit` reported 0 vulnerabilities (`critical: 0, high: 0, moderate: 0, low: 0, info: 0`); the plugin imports zero external runtime npm packages.

---

# Security Audit — anp-05-extract-to-note
**Date**: 2026-12-02
**Auditor**: Agent

## Summary
| Severity | Count |
|----------|-------|
| 🔴 Critical | 0 |
| 🟡 Warning | 0 |
| 🟢 Passed | 6 |

## Findings

### 🔴 Critical
- None found.

### 🟡 Warning
- None found.

### 🟢 Passed
- **Secrets Detection**: No hardcoded API keys, tokens, passwords, secrets, or long credential-like literals found in `extract-to-note.js`, `lib/*.js`, or `build/extract-to-note.compiled.js`.
- **Code Execution**: No `eval()`, `new Function()`, or dynamic code execution patterns found.
- **DOM / HTML XSS**: No `innerHTML`, `outerHTML`, `document.write()`, `insertAdjacentHTML()`, or HTML template builders found; all output is Markdown passed to `app.insertNoteContent` and `app.context.replaceSelection`.
- **Network & URL Hygiene**: No outbound `fetch()` calls or insecure `http://` URLs; only the static `https://www.amplenote.com/notes/` URL base is used.
- **Input & Error Handling**: `noteUuid`, `note`, `Date`, and string arguments are validated at module boundaries in `lib/amplenoteApi.js` and `lib/formatting.js`, and `app.*` calls are wrapped in `try/catch`.
- **Dependency Analysis**: `npm audit` reported 0 vulnerabilities (`critical: 0, high: 0, moderate: 0, low: 0, info: 0`); the plugin imports zero external runtime npm packages.
