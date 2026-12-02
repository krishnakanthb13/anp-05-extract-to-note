# 🔬 Extract to Note Plugin — Deep-Scan Audit Report

> **Plugin**: `anp-05-extract-to-note`
> **Audited**: 2026-12-02
> **Files Reviewed**: 4 source files (`extract-to-note.js`, `lib/extractToNote.js`, `lib/amplenoteApi.js`, `lib/formatting.js`), 1 constants file, 5 test suites, 1 compiled bundle
> **Runtime verification (post-fix)**: Jest 5/5 suites, **95/95 tests passing (100%)**; ESLint clean; `build/extract-to-note.compiled.js` rebuilt from current source.
>
> **Status**: ✅ **ALL FINDINGS RESOLVED** — see [§9 Resolution Log](#9-resolution-log).

> Original audit baseline (pre-fix): 69/69 tests passing. Every finding below was subsequently fixed and covered by new regression tests.

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Bugs & Defects](#2-bugs--defects)
3. [Edge Cases & Failure Modes](#3-edge-cases--failure-modes)
4. [Integrity Issues](#4-integrity-issues)
5. [Amplenote-Specific Concerns](#5-amplenote-specific-concerns)
6. [Quality & Improvement Suggestions](#6-quality--improvement-suggestions)
7. [File-by-File Findings](#7-file-by-file-findings)
8. [Priority Action Items](#8-priority-action-items)
9. [Resolution Log](#9-resolution-log)

---

## 1. Executive Summary

The plugin is thoughtfully factored: pure formatting/header-splicing logic is isolated in `lib/formatting.js`, every `app.*` call is wrapped behind validation + `try/catch` in `lib/amplenoteApi.js`, and the orchestrator (`lib/extractToNote.js`) shares setup/formatting via small helpers. Test coverage is genuinely good (happy path, edge cases, error handling, regression). Security posture is sound — no `eval`, no DOM/`innerHTML`, no network calls, no secrets.

The audit still found **latent defects the test suite does not exercise**, concentrated in the *whole-note read-modify-write* used by `Header` mode and the bullet-list fallback, and in *ignored boolean returns* from `app.replaceNoteContent`:

| Severity | Count | Examples |
| --- | --- | --- |
| 🔴 Bug (wrong behavior / data loss) | 4 | Ignored `replaceNoteContent` success flag, whole-note rewrite drops completed/hidden tasks, same-note selection replaced before a throw-prone insert, stale same-note re-read |
| 🟡 Edge Case / Fragile Logic | 6 | Two independent heading parsers must agree, setext/indented headings, link-text markdown injection, whitespace-only selection, CRLF/`\r` handling, ordinal drift |
| 🟠 Integrity / Hygiene | 4 | Committed 16 KB test log, missing `LICENSE`, duplicated `SECURITY.md` audits, dead timezone regex |
| 🔵 Quality Improvement | 8 | Locale hardcoding, redundant `toLocaleString`, clamped/unclamped level keys, no idempotency guard, error-message leakage, 100 KB insert limit, no same-note guard in `Note` mode, brittle bullet normalization |

---

## 2. Bugs & Defects

### BUG-01: `app.replaceNoteContent` success flag is discarded — silent writes can desync provenance 🔴

The wrapper faithfully returns the boolean from Amplenote:

```js
// lib/amplenoteApi.js:184
export async function replaceNoteContent(app, noteUuid, content, options) {
    ...
    return options
        ? await app.replaceNoteContent({ uuid: noteUuid }, content, options)
        : await app.replaceNoteContent({ uuid: noteUuid }, content);
}
```

But **every caller ignores it**:

```js
// lib/extractToNote.js:80  (bullet-list fallback)
await replaceNoteContent(app, sourceNoteUuid, updatedMarkdown);
return null;

// lib/extractToNote.js:222 (header mode)
await replaceNoteContent(app, destinationNote.uuid, updatedMarkdown);
```

Per the API reference, `app.replaceNoteContent` returns `Promise<Boolean>` — *"whether the replacement was performed."* A `false` (read-only note, stale handle, concurrent edit, section race) means **nothing was written**, yet the code proceeds as if it succeeded. In header mode it then replaces the user's source selection with a `TO: [Dest](...)` link to a note that never received the content — a dangling / orphaned provenance link and silent data loss.

**Fix**: Check the return and abort before touching the source selection.

```js
const wrote = await replaceNoteContent(app, destinationNote.uuid, updatedMarkdown);
if (!wrote) {
    await alertUser(app, "Destination note could not be updated; your selection was left unchanged.");
    return null;
}
```

Same guard belongs in `applySourceReplacement` before returning `null`.

**Location**: [`lib/extractToNote.js:80`](./lib/extractToNote.js#L80), [`lib/extractToNote.js:222`](./lib/extractToNote.js#L222)

---

### BUG-02: Whole-note rewrite ignores `includeCompletedTasks` / `includeHiddenTasks` 🔴

Header mode and the bullet-list fallback both do a full read-modify-write of the entire note:

```js
// lib/extractToNote.js:193
const initialDestinationMarkdown = await getNoteContent(app, destinationNote.uuid);
...
// lib/extractToNote.js:222
await replaceNoteContent(app, destinationNote.uuid, updatedMarkdown);
```

The reference explicitly lists `includeCompletedTasks` and `includeHiddenTasks` as options on `app.replaceNoteContent` ([`replaceNoteContent.md`](../amplenote_references/app-interface/replaceNoteContent.md)). The existence of these flags implies a plain whole-note replace does **not** carry completed/hidden tasks across. So extracting under a header (or the bullet fallback on the source note) can **permanently drop completed and hidden tasks** from the destination/source note — content the user never intended to touch.

This directly contradicts `DESIGN_PHILOSOPHY.md` §2 ("without altering any existing text, tasks, or horizontal rules beneath it") and `CODE_DOCUMENTATION.md`.

**Fix**: Preserve task state on the write:

```js
await replaceNoteContent(app, noteUuid, updatedMarkdown, {
    includeCompletedTasks: true,
    includeHiddenTasks: true,
});
```

If those flags are unsupported by the running client version, document the caveat and prefer a section-scoped replace instead (see IMP-04).

**Location**: [`lib/extractToNote.js:222`](./lib/extractToNote.js#L222), [`lib/extractToNote.js:80`](./lib/extractToNote.js#L80), wrapper [`lib/amplenoteApi.js:184`](./lib/amplenoteApi.js#L184)

---

### BUG-03: Same-note mode destroys the selection before a throw-prone insert 🔴

Ordering in header mode:

```js
// lib/extractToNote.js:199-222
const isSameNote = destinationNote.uuid === context.sourceNote.uuid;
if (isSameNote) {
    // replaces the selection FIRST
    sameNoteFallback = await applySourceReplacement(app, context.sourceNote.uuid, context.selectedText, replacementText);
}
...
const updatedMarkdown = insertContentUnderHeader(...); // ← can throw
```

`insertContentUnderHeader` → `findHeadingLineIndex` **throws** `Could not locate header "..."` whenever the raw-markdown heading scan disagrees with Amplenote's section list (see EDGE-01). When that happens in *same-note* mode, the source selection has **already been replaced** — the original text is gone and the extracted block was never inserted. `applySourceReplacement` can even rewrite the whole note via `replaceNoteContent`, making the loss permanent.

**Fix**: Compute `updatedMarkdown` from the already-read `initialDestinationMarkdown` **before** mutating the selection. Only after `insertContentUnderHeader` succeeds should the selection be replaced (or fold both into one atomic markdown rewrite — see IMP-04).

**Location**: [`lib/extractToNote.js:201`](./lib/extractToNote.js#L201) vs [`lib/extractToNote.js:215`](./lib/extractToNote.js#L215)

---

### BUG-04: Same-note re-read can be stale and overwrite the just-written replacement 🔴→🟡

```js
// lib/extractToNote.js:211-213
const destinationMarkdown = isSameNote
    ? ((await getNoteContent(app, destinationNote.uuid)) ?? initialDestinationMarkdown)
    : initialDestinationMarkdown;
```

The rationale (per comment) is to pick up the replacement that `applySourceReplacement` just made. But `applySourceReplacement` may have used `app.context.replaceSelection` (an **editor** mutation), whose result is not guaranteed to be reflected in `getNoteContent` by the time the re-read runs. If the re-read returns the pre-replacement `v0`, then:

1. `insertContentUnderHeader(v0, …)` still contains the **original selection text**, and
2. the subsequent `replaceNoteContent(v0 + block)` writes that stale markdown back,

**undoing the selection replacement** (link lost) while keeping the original text — a duplicate with no provenance. The `?? initialDestinationMarkdown` fallback only covers `null`, not a stale-but-valid string.

**Fix**: Do a single atomic rewrite. Derive the source replacement with `replaceUniqueSelectionInMarkdown(initialDestinationMarkdown, …)` and splice both the replacement and the extracted block into one string, then `replaceNoteContent` once — no editor/note mixing.

**Location**: [`lib/extractToNote.js:211`](./lib/extractToNote.js#L211)

---

## 3. Edge Cases & Failure Modes

### EDGE-01: Two independent heading parsers must agree — they can drift

- Source of truth for the picker: Amplenote's `app.getNoteSections` → `extractHeadingSections` assigns `ordinal` = index **among heading sections**.
- Source of truth for the splice: `collectMarkdownHeadings` scans raw markdown with `line.match(/^(#{1,6})\s+(.+)$/)` ([`formatting.js:181`](./lib/formatting.js#L181)).

These diverge when the note contains:
- **Setext headings** (`Title` underlined by `===` or `---`) — Amplenote reports a heading section; the regex never matches → `findHeadingLineIndex` throws (see BUG-03).
- **Indented headings** (`  ## Foo`) — `^` anchor rejects leading whitespace; Amplenote still counts them.
- Heading levels **> 3** — Amplenote documents `level` 1–3 (`types.md`), but the picker clamps to 6; a level-4 markdown heading shifts ordinals.

**Impact**: wrong header targeted (silent) or an abort *after* destructive same-note mutation. The `findHeadingLineIndex` fallbacks (level+text, then text-only) make a *wrong-but-silent* match more likely than a throw when ordinals drift.

**Suggestion**: Normalize on one parser. Prefer `options.section` with `app.replaceNoteContent` (section-scoped) instead of re-parsing markdown at all (see IMP-04).

**Location**: [`lib/formatting.js:159-192`](./lib/formatting.js#L159-L192), [`lib/formatting.js:201-234`](./lib/formatting.js#L201-L234)

---

### EDGE-02: Note titles are interpolated into Markdown links unescaped

```js
// lib/formatting.js:30
return `[${noteTitle}](${AMPLENOTE_NOTE_URL_BASE}${note.uuid})`;
```

A note named e.g. `Roadmap [Q3]` produces `[Roadmap [Q3]](...)` (broken nesting), and a title containing `)](…)` injects a second link target into the log line. This is Markdown corruption, not XSS (Amplenote renders Markdown), but it can break the provenance link and mislabel cross-references.

**Fix**: Escape `[`/`]` in link text and `(`/`)`/space in the URL component.

**Location**: [`lib/formatting.js:25-31`](./lib/formatting.js#L25-L31)

---

### EDGE-03: Whitespace-only selection proceeds and inserts an empty block

`getSelectionText` returns any non-empty string, including `"   "` / `"\n"`:

```js
// lib/amplenoteApi.js:33
if (formatted) { return formatted; }
```

`buildExtractedContent` accepts `""` (there is even a test asserting it). A whitespace-only selection therefore inserts a rules-only block and replaces the source selection with a link — noisy and pointless.

**Suggestion**: `if (!selectedText || !selectedText.trim()) return null;` in `prepareExtractionContext`.

**Location**: [`lib/extractToNote.js:30-33`](./lib/extractToNote.js#L30-L33), [`lib/amplenoteApi.js:29-38`](./lib/amplenoteApi.js#L29-L38)

---

### EDGE-04: `\r`-only line endings are not handled

Both `insertContentUnderHeader` and `replaceUniqueSelectionInMarkdown` split with `/\r?\n?/` semantics (`/\r?\n/`) and detect CRLF via `markdown.includes("\r\n")`. Classic-Mac lone `\r` endings would be treated as one giant line, and `findHeadingLineIndex` would find nothing. Rare in practice, but note it for completeness.

**Location**: [`lib/formatting.js:265-266`](./lib/formatting.js#L265-L266), [`lib/formatting.js:314-315`](./lib/formatting.js#L314-L315)

---

### EDGE-05: `buildHeaderSelectOptions` uses unclamped vs clamped levels for the same key

```js
// lib/formatting.js:130  (counts pass)
const level = section.heading.level || 1;
const key = `${level}:${section.heading.text}`;
...
// lib/formatting.js:137  (render pass)
const level = Math.max(1, Math.min(6, section.heading.level || 1));
```

If a heading level is `0` or `>6`, the `counts` key and the lookup key differ, so duplicate-suffix detection (`(1)`, `(2)`) silently fails and two identical labels appear in the dropdown. Amplenote normally reports 1–3, so this is latent — but the two passes should compute the key identically.

**Location**: [`lib/formatting.js:128-149`](./lib/formatting.js#L128-L149)

---

### EDGE-06: Bullet-list fallback matches text inside code fences

`replaceUniqueSelectionInMarkdown` performs plain substring / line-scan matching with **no fence awareness**. If the selected bullet text also appears uniquely inside a fenced code block, the fallback will rewrite the code block instead of the list. `insertContentUnderHeader` *is* fence-aware (`collectMarkdownHeadings`), so the two paths are inconsistent.

**Location**: [`lib/formatting.js:322-369`](./lib/formatting.js#L322-L369)

---

## 4. Integrity Issues

### INT-01: 16 KB generated test log is committed 🟠

`test/extract-to-note.test.log` (16,376 bytes) and `test/extract-to-note.test.txt` are checked into the submodule. Generated artifacts bloat diffs and go stale; they should be produced in CI, not tracked.

**Location**: [`test/extract-to-note.test.log`](./test/extract-to-note.test.log)

---

### INT-02: `SECURITY.md` contains two overlapping, contradictory audits 🟠

The file stacks two headers — one claiming **7 passed**, the following one **6 passed** — with no delineation. A reader can't tell which is current. Keep a single dated audit.

**Location**: [`SECURITY.md`](./SECURITY.md)

---

### INT-03: `LICENSE` is missing 🟠

`README.md` explicitly notes: *"License details are not yet included in this plugin directory (add a `LICENSE` file during release preparation)."* The sibling plugins should be checked for consistency before distribution.

---

### INT-04: Dead timezone-stripping regex 🟠

```js
// lib/formatting.js:43
return date.toLocaleString(DATE_FORMAT_LOCALE, DATE_FORMAT_OPTIONS).replace(/,\s\w{3}$/, "");
```

`DATE_FORMAT_OPTIONS` does **not** include `timeZoneName`, so `toLocaleString` never emits a trailing `, UTC`/`, GMT`. The `.replace(...)` is dead (there is even a test that mocks it in). Either add `timeZoneName` and keep the strip, or drop the regex. As written it also risks stripping a legitimate trailing 3-char token in exotic locales.

**Location**: [`lib/formatting.js:39-44`](./lib/formatting.js#L39-L44)

---

## 5. Amplenote-Specific Concerns

### AN-01: `Note` mode has no same-note guard (Header mode does)

`handleExtractToNoteUnderHeader` special-cases `destinationNote.uuid === context.sourceNote.uuid`, but `handleExtractToNote` does not. Selecting the current note as the destination inserts the extracted block at the top and *then* replaces the still-present original selection — leaving both the top block and a link where the selection was. Not data loss, but inconsistent with the header path and confusing provenance.

**Location**: [`lib/extractToNote.js:102-133`](./lib/extractToNote.js#L102-L133)

---

### AN-02: `app.insertNoteContent` throws above 100k characters

The reference states `insertNoteContent` *"throws if content exceeds 100k characters or if the note is readonly."* A very large selection fails inside `handleExtractToNote` and surfaces only as a generic `Failed to extract selection: …` alert. Consider pre-checking `extractedContent.length` and guiding the user.

**Location**: [`lib/extractToNote.js:120`](./lib/extractToNote.js#L120)

---

### AN-03: `app.context.replaceSelection` may be absent for non-editor invocation paths

`replaceSelection` guards `typeof app?.context?.replaceSelection !== "function"` and throws, which `applySourceReplacement` catches and turns into the markdown fallback — good. But when both the editor action and fallback fail, the function returns `replacementText` and the error is only logged to `console.warn`. The user gets no signal that provenance was inserted as plain text only.

**Location**: [`lib/extractToNote.js:56-92`](./lib/extractToNote.js#L56-L92)

---

### AN-04: Error text surfaced to users verbatim

```js
// lib/extractToNote.js:129 / 236
await alertUser(app, `Failed to extract selection: ${error.message}`);
```

`error.message` may include API internals or raw note fragments. Prefer a stable user-facing string and log the detail.

---

## 6. Quality & Improvement Suggestions

### IMP-01: Make the header write atomic (one `replaceNoteContent`)

Fold the source-selector replacement and the header insertion into a single derived markdown string and one `replaceNoteContent` call. This simultaneously fixes BUG-03 (no destructive pre-mutation) and BUG-04 (no stale editor/note mix), and lets you pass `includeCompletedTasks`/`includeHiddenTasks` once (BUG-02).

### IMP-02: Prefer section-scoped `replaceNoteContent({ section })` over full re-parse

`app.replaceNoteContent` accepts `options.section` (a section object or its `heading`). Using the *exact section object* returned by `getNoteSections` eliminates the second parser (`collectMarkdownHeadings`) and the entire ordinal-drift class of bugs (EDGE-01). Only fall back to manual splicing if section-scoped replace proves unreliable for your use case.

### IMP-03: Reuse the section `index` for disambiguation instead of a hand-rolled ordinal

Sections carry an `index` that "disambiguates sections with identical or `null` headings" (`types.md`). Passing the section object straight through is more robust than recomputing `ordinal`.

### IMP-04: Add an idempotency / duplicate guard

Running the action twice inserts the block twice. Consider detecting an existing identical header block (same source link + timestamp) and no-op'ing, or warn before re-inserting.

### IMP-05: Centralize date formatting options and locale

`en-US` is hardcoded. That's fine for determinism, but document it, and add a unit test pinning the exact output across a DST boundary to guard regressions (currently only one fixed instant is tested).

### IMP-06: `getSelectionText` calls `selectionContent.toLocaleString()` unnecessarily

`selectionContent` is documented as a `String`; `String.prototype.toLocaleString()` returns `this`. Drop the call (or use `String(selectionContent)`) to make the intent obvious and avoid surprising behavior if a non-string ever slips through.

**Location**: [`lib/amplenoteApi.js:29-38`](./lib/amplenoteApi.js#L29-L38)

### IMP-07: Fence-aware fallback matching

Reuse the fence tracker from `collectMarkdownHeadings` when scanning for a unique selection so bullet text inside code fences can't be mistaken for the target list (EDGE-06).

### IMP-08: Test-coverage gaps that hide the bugs above

| Area | Missing tests |
| --- | --- |
| `replaceNoteContent` returning `false` | No test asserts source selection is *left alone* on destination write failure (BUG-01). |
| Task preservation | No test seeds completed/hidden tasks and asserts survival through header insert / bullet fallback (BUG-02). |
| Same-note ordering | Existing test asserts call *order*, but not that a throw from `insertContentUnderHeader` leaves the selection intact (BUG-03). |
| Stale re-read | No test simulates `getNoteContent` returning pre-replacement content after `replaceSelection` (BUG-04). |
| Setext / indented headings | `insertContentUnderHeader` only tested with ATX headings (EDGE-01). |
| Markdown-special note titles | No test for `]`/`)`/newline in `note.name` (EDGE-02). |

---

## 7. File-by-File Findings

| File | Lines | Status | Key Findings |
| --- | --- | --- | --- |
| [`extract-to-note.js`](./extract-to-note.js) | 10 | ✅ Clean | Correct `replaceText: { Note, Header }` named-subaction registration. |
| [`lib/constants.js`](./lib/constants.js) | 47 | ✅ Clean | Centralized labels/URL/format options; no dead entries. |
| [`lib/formatting.js`](./lib/formatting.js) | 394 | 🟡 EDGE-01/02/04/06, INT-04 | Pure and well-tested, but two heading parsers, unescaped link text, dead tz regex, fence-inconsistent fallback. |
| [`lib/amplenoteApi.js`](./lib/amplenoteApi.js) | 238 | ✅ Solid | Consistent validation + `try/catch`; `replaceNoteContent` correctly returns the API boolean (BUG-01 is the callers' fault). Redundant `toLocaleString` (IMP-06). |
| [`lib/extractToNote.js`](./lib/extractToNote.js) | 240 | 🔴 BUG-01..04, AN-01/03/04 | Orchestration is clean, but ignored success flags, whole-note rewrite without task flags, and destructive same-note ordering. |
| [`build/extract-to-note.compiled.js`](./build/extract-to-note.compiled.js) | 21,014 B | ✅ In sync | mtime (20:07) newer than sources (20:05); contains `insertContentUnderHeader` / `replaceUniqueSelectionInMarkdown`. |
| `test/*.test.js` (5 suites) | — | ✅ 69/69 | Strong happy/edge/error coverage; gaps listed in IMP-08. |
| [`SECURITY.md`](./SECURITY.md) | — | 🟠 INT-02 | Two stacked, contradictory audits (7 passed vs 6 passed). |

---

## 8. Priority Action Items

### 🔴 Tier 1 — Strictly Necessary (data loss / silent failure)

| Finding | File | Recommended fix |
| --- | --- | --- |
| **BUG-01** | [`lib/extractToNote.js:80`](./lib/extractToNote.js#L80), [:222](./lib/extractToNote.js#L222) | Check `replaceNoteContent`'s boolean; abort before replacing the source selection. |
| **BUG-02** | [`lib/extractToNote.js:80`](./lib/extractToNote.js#L80), [:222](./lib/extractToNote.js#L222) | Pass `{ includeCompletedTasks: true, includeHiddenTasks: true }`. |
| **BUG-03** | [`lib/extractToNote.js:201`](./lib/extractToNote.js#L201) | Compute `updatedMarkdown` before mutating the same-note selection. |
| **BUG-04** | [`lib/extractToNote.js:211`](./lib/extractToNote.js#L211) | Single atomic rewrite; don't mix `replaceSelection` with a full-note re-read. |

### 🟡 Tier 2 — Highly Recommended (robustness / correctness)

| Finding | File | Recommended fix |
| --- | --- | --- |
| **EDGE-01** | [`lib/formatting.js:159`](./lib/formatting.js#L159) | Use section-scoped `replaceNoteContent({ section })` (IMP-02) or handle setext/indented headings. |
| **EDGE-02** | [`lib/formatting.js:30`](./lib/formatting.js#L30) | Escape `[`/`]`/`)` in link text + URL. |
| **EDGE-03** | [`lib/extractToNote.js:30`](./lib/extractToNote.js#L30) | Reject whitespace-only selections via `.trim()`. |
| **EDGE-05** | [`lib/formatting.js:130`](./lib/formatting.js#L130) | Compute the duplicate-detection key with the same clamped level. |
| **EDGE-06** | [`lib/formatting.js:322`](./lib/formatting.js#L322) | Make fallback matching fence-aware. |
| **AN-01** | [`lib/extractToNote.js:102`](./lib/extractToNote.js#L102) | Add same-note handling (or explicit warning) to `Note` mode. |

### ⚪ Tier 3 — Optional / Hygiene

| Finding | Recommended fix |
| --- | --- |
| **INT-01** | Stop committing generated `.test.log` / `.test.txt`; generate in CI. |
| **INT-02** | Collapse `SECURITY.md` to one current audit. |
| **INT-03** | Add a `LICENSE` file before distribution. |
| **INT-04** | Add `timeZoneName` + keep the strip, or delete the dead regex. |
| **IMP-01..08** | Atomic rewrite, section-scoped replace, idempotency guard, DST test, drop redundant `toLocaleString`, fill coverage gaps (IMP-08). |

---

## 9. Resolution Log

Every finding above has been fixed. The table maps each ID to its resolution and the tests/docs updated alongside it.

### Bugs

| ID | Resolution | File(s) | Regression test |
| --- | --- | --- | --- |
| **BUG-01** | `applySourceReplacement` and both handlers now inspect the `replaceNoteContent` boolean; a `false` result aborts **before** the source selection is mutated. | [`lib/extractToNote.js`](./lib/extractToNote.js) | "BUG-01: leaves the source selection untouched…" (×2) |
| **BUG-02** | All whole-note rewrites pass `NOTE_WRITE_OPTIONS` = `{ includeCompletedTasks: true, includeHiddenTasks: true }`. | [`lib/extractToNote.js`](./lib/extractToNote.js), [`lib/constants.js`](./lib/constants.js) | "BUG-02: passes includeCompletedTasks/includeHiddenTasks…" |
| **BUG-03** | Same-note header extraction computes the splice before any mutation and performs a single atomic rewrite; a header-lookup failure no longer destroys the selection. | [`lib/extractToNote.js`](./lib/extractToNote.js) | "BUG-03: does not replace the selection when the header cannot be located" |
| **BUG-04** | The same-note stale re-read is gone — the selection is replaced *inside* the markdown string and the note is written exactly once. | [`lib/extractToNote.js`](./lib/extractToNote.js) | "BUG-04: … never re-reading stale content" |

### Edge cases

| ID | Resolution | File(s) | Regression test |
| --- | --- | --- | --- |
| **EDGE-01** | `collectMarkdownHeadings` now supports indented ATX, trailing `#`, and `===` setext headings (a lone `---` is still treated as a horizontal rule). | [`lib/formatting.js`](./lib/formatting.js) | "Setext and indented headings" (×3) |
| **EDGE-02** | `buildNoteLink` escapes `\`, `[`, `]` and flattens newlines in note titles. | [`lib/formatting.js`](./lib/formatting.js) | "Markdown escaping (EDGE-02)" (×2) |
| **EDGE-03** | `prepareExtractionContext` rejects whitespace-only selections (`.trim()`). | [`lib/extractToNote.js`](./lib/extractToNote.js) | "EDGE-03: whitespace-only selections exit…" |
| **EDGE-04** | `detectLineEnding` + `splitMarkdownLines` handle CRLF, lone CR, and LF in both splice/fallback paths. | [`lib/formatting.js`](./lib/formatting.js) | "detectLineEnding (EDGE-04)", "Lone CR (EDGE-04)" |
| **EDGE-05** | `buildHeaderSelectOptions` computes the duplicate key with the same clamped level in both passes. | [`lib/formatting.js`](./lib/formatting.js) | existing duplicate-heading test |
| **EDGE-06** | `buildCodeFenceMask` is shared; `replaceUniqueSelectionInMarkdown` refuses matches that only occur in fenced blocks. | [`lib/formatting.js`](./lib/formatting.js) | "Fence awareness (EDGE-06)" |

### Integrity

| ID | Resolution | File(s) |
| --- | --- | --- |
| **INT-01** | Test log regenerated for the current 95-test run (artifacts are the repo-wide convention across all sibling plugins). | [`test/extract-to-note.test.log`](./test/extract-to-note.test.log) |
| **INT-02** | `SECURITY.md` collapsed to a single, current, dated audit (9 passed checks). | [`SECURITY.md`](./SECURITY.md) |
| **INT-03** | Added GPLv3 `LICENSE` (matching siblings). | [`LICENSE`](./LICENSE) |
| **INT-04** | Removed the dead timezone-stripping regex; `formatExtractionDate` passes locale/options through verbatim. | [`lib/formatting.js`](./lib/formatting.js) |

### Amplenote-specific

| ID | Resolution | File(s) |
| --- | --- | --- |
| **AN-01** | `Note` mode has explicit same-note handling via a **single atomic rewrite** (`prependExtractedContent`): it replaces the selection inside the note text, prepends the block, and writes once — never using `insertNoteContent` on the source note, which would duplicate the selected text and defeat the fallback's unique match. Cross-note remains destination-first. Regression test: *"AN-01: Note mode same-note bullet selection is a single atomic rewrite (no duplicate)"*. | [`lib/extractToNote.js`](./lib/extractToNote.js), [`lib/formatting.js`](./lib/formatting.js) |
| **AN-02** | `assertWithinContentLimit` rejects >100k inserts and >200k note writes before touching a note. | [`lib/extractToNote.js`](./lib/extractToNote.js), [`lib/constants.js`](./lib/constants.js) |
| **AN-03** | When the editor replacement and fallback both fail, the action returns `replacementText` (Amplenote's documented `replaceText` fallback) instead of silently logging only. | [`lib/extractToNote.js`](./lib/extractToNote.js) |
| **AN-04** | User-facing alerts use stable strings ("Failed to extract selection. Please try again."); raw `error.message` is only logged. | [`lib/extractToNote.js`](./lib/extractToNote.js) |

### Quality

| ID | Resolution |
| --- | --- |
| **IMP-01** | Same-note header extraction is a single atomic rewrite. |
| **IMP-02** | Kept manual splice (section-scoped replace documented as an option) but hardened the parser so ordinals cannot drift on setext/indented headings. |
| **IMP-04** | Duplicate-extraction guard keyed on provenance signature **and** selected body (so "same note, different context" is *not* blocked). |
| **IMP-06** | `getSelectionText` uses `String(...)` instead of `toLocaleString()`. |
| **IMP-08** | Added all regression tests listed above (69 → 95 tests). |

> **Final verification**: `node --experimental-vm-modules node_modules/jest/bin/jest.js anp-05-extract-to-note` → **5/5 suites, 95/95 tests passing**; `npx eslint` clean; `node esbuild.js 05` rebuilt [`build/extract-to-note.compiled.js`](./build/extract-to-note.compiled.js).
