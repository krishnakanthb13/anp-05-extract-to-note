# Social Media Release Drafts

## Title
Released: Extract to Note v0.0.18

---

## LinkedIn
Just shipped Extract to Note v0.0.18 for Amplenote! 🚀

When refactoring long meeting notes or research docs in Amplenote, you often want to pull a highlighted section or bullet list out into another note—and leave a clean, dated link behind so you never lose context.

With v0.0.18, Extract to Note goes beyond inserting at the top of a note and adds non-destructive Header targeting along with full reliability hardening:

1. Extract to Top or Under Any Header: Pick "Note" to insert at the top of the destination note, or "Header" to select a destination note, click Next, and pick any heading from a dropdown—splicing your extracted block right underneath while leaving all existing content, tasks, and sections intact.

2. Bullet-List Replacement Fallback: Amplenote's editor replaceSelection often returns false on multi-item bullet lists after modal prompts. The plugin automatically falls back to a fence-aware, relative-indentation-safe Markdown match so bullet selections are reliably replaced with a dated TO: link.

3. Atomic Same-Note & Task-Preserving Writes: Every whole-note write preserves completed and hidden tasks, checks write-success flags before touching your source selection, enforces Amplenote's 100k/200k limits, and performs a single atomic rewrite when extracting within the same note.

4. Open-Source & Verified: Modularized into clean ES modules, bundled with esbuild, audited for security (0 vulnerabilities), GPL v3 licensed, and backed by 95 Jest unit and regression tests.

Install directly in Amplenote:
https://www.amplenote.com/plugins/JRm6xBYBTDYLRx3NzTJ1GBvp

Watch the walkthrough video:
https://youtu.be/R9eqXmD8v-E

Check out the source code, installation guide, and release notes on GitHub:
https://github.com/krishnakanthb13/anp-05-extract-to-note

#OpenSource #Dev #Update #Amplenote #PKM #NoteTaking #JavaScript #Productivity

---

## Twitter/X
Extract to Note v0.0.18 for @amplenote 🚀 Extract text & bullets to top or under any header.
Install: https://www.amplenote.com/plugins/JRm6xBYBTDYLRx3NzTJ1GBvp
Video: https://youtu.be/R9eqXmD8v-E
Repo: https://github.com/krishnakanthb13/anp-05-extract-to-note #OpenSource

---

## Bluesky
Extract to Note v0.0.18 for Amplenote 🚀 Extract text & bullets to top of note or under any header.
Install: https://www.amplenote.com/plugins/JRm6xBYBTDYLRx3NzTJ1GBvp
Video: https://youtu.be/R9eqXmD8v-E
Code: https://github.com/krishnakanthb13/anp-05-extract-to-note #PKM

---

## Mastodon
Extract to Note v0.0.18 for Amplenote is live! 🚀

Extract text or bullet lists to the top of a note (Note) or directly under any heading (Header)—preserving tasks & dated links (95 Jest tests, GPL-3.0).

Install: https://www.amplenote.com/plugins/JRm6xBYBTDYLRx3NzTJ1GBvp
Video: https://youtu.be/R9eqXmD8v-E
Repo: https://github.com/krishnakanthb13/anp-05-extract-to-note

#Amplenote #OpenSource #JavaScript #PKM

---

## Reddit
**Suggested Subreddits**: `r/Amplenote`, `r/NoteTaking`, `r/PKM`, `r/Productivity`, `r/javascript`, `r/webdev`, `r/programming`, `r/SideProject`

**Suggested Title**:
`[Release] Extract to Note v0.0.18 for Amplenote — extract text & bullet lists to top of note or directly under any header (95 Jest tests, GPL v3)`

Hey everyone!

I just finished upgrading, auditing, and packaging **Extract to Note v0.0.18**, an open-source (GPL v3) Amplenote `replaceText` plugin that moves selected Markdown content into another note while leaving a dated bidirectional link trail in both notes.

### What's New in v0.0.18
- **Two Menu Options (`Note` & `Header`)**: Concise action names so Amplenote's selection menu never truncates them.
  - **Note**: Inserts the formatted extraction block at the top of the destination note.
  - **Header**: Two-step prompt (pick destination note -> **Next** -> pick a heading from `app.getNoteSections`) that splices the extracted block right beneath that heading without touching any existing content underneath.
- **Interesting Technical Fixes**:
  - **Non-destructive heading splice**: Amplenote's `app.insertNoteContent` only targets top/bottom, and `app.replaceNoteContent(..., { section })` overwrites the entire section body (while `getNoteSections` also splits at `---` horizontal rules). The plugin reads the note via `getNoteContent`, parses ATX/indented/`===` setext headings outside fenced code blocks, splices right under the target heading, and writes with `{ includeCompletedTasks: true, includeHiddenTasks: true }`.
  - **Bullet-list selection fallback**: When `app.context.replaceSelection` returns `false` on multi-bullet selections, a 3-tier fallback matches the unique Markdown list block (normalizing `*`/`-`/`+` markers while preserving relative nested indentation) and rewrites cleanly.
  - **Atomic same-note rewrites & idempotency**: Same-note extractions (both `Note` and `Header` modes) perform one atomic read-modify-write pass, and a content-keyed provenance check prevents accidental duplicate extractions.

### Quality & Links
- **One-Click Install (Amplenote Plugin Directory)**: https://www.amplenote.com/plugins/JRm6xBYBTDYLRx3NzTJ1GBvp
- **Walkthrough Video**: https://youtu.be/R9eqXmD8v-E
- **GitHub Repo**: https://github.com/krishnakanthb13/anp-05-extract-to-note
- **Tests**: 5 Jest suites, **95/95 tests passing**, ESLint & Prettier clean, zero external runtime dependencies.

Feedback and contributions are welcome!
