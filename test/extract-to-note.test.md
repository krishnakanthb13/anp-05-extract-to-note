# Test Report — extract-to-note (anp-05)

**Date**: 2026-12-02

| Metric | Result |
|:---|:---|
| Total test suites | 5 ✅ |
| Total tests | 40 |
| Passed | 40 ✅ |
| Failed | 0 ❌ |
| Skipped | 0 ⚠️ |
| Confidence Score | 10/10 |
| Regression Coverage | Yes |

## Test Suite Breakdown

| Suite | Tests | Coverage | Status |
|:---|---:|:---|:---|
| `test/constants.test.js` | 3 | Happy Path | ✅ Pass |
| `test/formatting.test.js` | 11 | Happy Path, Edge Cases, Error Handling, Regression | ✅ Pass |
| `test/amplenoteApi.test.js` | 15 | Happy Path, Edge Cases, Error Handling | ✅ Pass |
| `test/extractToNote.test.js` | 7 | Happy Path, Edge Cases, Error Handling, Regression | ✅ Pass |
| `test/extract-to-note.test.js` | 4 | Happy Path, Edge Cases, Error Handling | ✅ Pass |

## Regression & Runtime Notes

- **Prompt Cancellation Guard**: Verified that cancelling `app.prompt` (`null` return) resolves gracefully to `null` without throwing a `TypeError` or mutating notes.
- **Empty Selection & Missing Note Guards**: Verified early `null` return on empty selection and graceful alert + `null` return when `findCurrentNote` returns `null` or `insertNoteContent` / `replaceSelection` fails.
- **Timezone Suffix Observation**: `formatExtractionDate` currently applies `.replace(/,\s\w{3}$/, "")`. In modern Node.js ICU (`en-US`), `toLocaleString` with `timeZoneName: "short"` can emit space-separated or offset suffixes such as `GMT+5:30` (without a leading comma), which the existing regex does not strip. Preserved as-is without modifying source files.

## Artifacts

- [extract-to-note.test.log](./extract-to-note.test.log)
- [extract-to-note.test.txt](./extract-to-note.test.txt)
- [extract-to-note.test.md](./extract-to-note.test.md)
