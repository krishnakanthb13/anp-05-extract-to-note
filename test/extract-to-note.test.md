# Test Report — extract-to-note (anp-05)

**Date**: 2026-12-02

| Metric | Result |
|:---|:---|
| Total test suites | 5 ✅ |
| Total tests | 69 |
| Passed | 69 ✅ |
| Failed | 0 ❌ |
| Skipped | 0 ⚠️ |
| Confidence Score | 10/10 |
| Regression Coverage | Yes |

## Test Suite Breakdown

| Suite | Tests | Coverage | Status |
|:---|---:|:---|:---|
| `test/constants.test.js` | 4 | Happy Path | ✅ Pass |
| `test/formatting.test.js` | 26 | Happy Path, Edge Cases, Error Handling, Regression | ✅ Pass |
| `test/amplenoteApi.test.js` | 17 | Happy Path, Edge Cases, Error Handling | ✅ Pass |
| `test/extractToNote.test.js` | 17 | Happy Path, Edge Cases, Error Handling, Regression | ✅ Pass |
| `test/extract-to-note.test.js` | 5 | Happy Path, Edge Cases, Error Handling | ✅ Pass |

## Feature & Regression Coverage

- **Header Targeting (`replaceText.Header`)**: Verified two-step prompt flow (note picker with `Next` primary action → `app.getNoteSections` → header `select` dropdown), direct splicing beneath the chosen heading via `insertContentUnderHeader`, and full preservation of existing tasks, paragraphs, horizontal rules, and later sections.
- **Formatting Fixes**: Verified `formatExtractionDate` omits `timeZoneName` so no `GMT+5:30` / timezone suffix leaks, `buildExtractedContent` uses the clean formatted timestamp instead of raw `Date.toString()`, and `buildNoteLink` falls back to `"Untitled Note"` when `note.name` is blank or `null`.
- **Same-Note & Edge Guards**: Verified same-note header extraction replaces selection before rewriting note content, empty-header notes alert and exit cleanly, and cancelled prompts return `null` with no side effects.

## Artifacts

- [extract-to-note.test.log](./extract-to-note.test.log)
- [extract-to-note.test.txt](./extract-to-note.test.txt)
- [extract-to-note.test.md](./extract-to-note.test.md)
