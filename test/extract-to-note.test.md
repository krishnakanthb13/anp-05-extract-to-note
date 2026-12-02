# Test Report — extract-to-note (anp-05)

**Date**: 2026-12-02

| Metric | Result |
|:---|:---|
| Total test suites | 5 ✅ |
| Total tests | 95 |
| Passed | 95 ✅ |
| Failed | 0 ❌ |
| Skipped | 0 ⚠️ |
| Confidence Score | 10/10 |
| Regression Coverage | Yes |

## Test Suite Breakdown

| Suite | Tests | Coverage | Status |
|:---|---:|:---|:---|
| `test/constants.test.js` | 4 | Happy Path | ✅ Pass |
| `test/formatting.test.js` | 42 | Happy Path, Edge Cases, Error Handling, Regression | ✅ Pass |
| `test/amplenoteApi.test.js` | 17 | Happy Path, Edge Cases, Error Handling | ✅ Pass |
| `test/extractToNote.test.js` | 27 | Happy Path, Edge Cases, Error Handling, Regression, Audit (BUG/EDGE/IMP) | ✅ Pass |
| `test/extract-to-note.test.js` | 5 | Happy Path, Edge Cases, Error Handling | ✅ Pass |

## Feature & Regression Coverage

- **Header Targeting (`replaceText.Header`)**: Verified two-step prompt flow (note picker with `Next` primary action → `app.getNoteSections` → header `select` dropdown), direct splicing beneath the chosen heading via `insertContentUnderHeader`, and full preservation of existing tasks, paragraphs, horizontal rules, and later sections.
- **Write Integrity (BUG-01..04)**: Tests assert the source selection is left untouched when `app.replaceNoteContent` returns `false`; every whole-note rewrite passes `{ includeCompletedTasks, includeHiddenTasks }`; same-note header extraction performs exactly one atomic rewrite (read once/write once, no editor selection mutation, no stale re-read); and a failed header locator never mutates the selection.
- **Same-Note Note Mode (AN-01)**: Verified that extracting to the *source* note in **Note** mode never calls `insertNoteContent` (which would duplicate the selection), instead performing a single atomic rewrite that replaces the in-body list with the provenance link and prepends the extracted block.
- **Heading Parser (EDGE-01/06)**: `insertContentUnderHeader` handles ATX, indented ATX, and `===` setext headings, ignores headings inside code fences, and never mistakes a standalone `---` horizontal rule for a setext underline.
- **Selection Matching (EDGE-04/06)**: `replaceUniqueSelectionInMarkdown` handles CRLF, lone-CR, and LF line endings, and refuses to match text that only appears inside a fenced code block.
- **Markdown Escaping (EDGE-02)**: Note titles containing `[`/`]` or newlines are escaped so provenance links stay valid.
- **Idempotency (IMP-04)**: Re-extracting the exact same selection into a note is skipped with a notice, while a *different* selection from the same source note to the same destination is still allowed (guarded by provenance signature **and** body text).
- **Limits & Hygiene (AN-02/EDGE-03/INT-04)**: Over-limit extracts (100k insert / 200k note) are rejected before writing; whitespace-only selections exit without prompting; `formatExtractionDate` passes locale/options through unchanged with no timezone suffix.

## Artifacts

- [extract-to-note.test.log](./extract-to-note.test.log)
- [extract-to-note.test.txt](./extract-to-note.test.txt)
- [extract-to-note.test.md](./extract-to-note.test.md)
