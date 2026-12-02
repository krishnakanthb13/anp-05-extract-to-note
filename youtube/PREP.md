# YouTube Video Preparation (PREP.md)

This document contains packaging metadata, a Gemini 3.8 Flash TTS Director Prompt, and synchronized walkthrough scripts for the **Extract to Note Plugin** (`v0.0.18`) in Amplenote.

---

## 1. Packaging Metadata

### Title Options
* **Option A (Clear & Direct):** How to Use the Extract to Note Plugin in Amplenote
* **Option B (Benefit-driven):** Move Text & Bullet Lists Under Any Header in Amplenote with Extract to Note!

### Thumbnail Plan
- **Background:** Use Amplenote's dark mode color (`#1E1E1E`) as the solid background color.
- **Text Formatting:**
  - **"AMPLENOTE PLUGIN:"** must be uppercase, using a vibrant Amplenote blue (`#007AFF`), aligned to the center.
  - **EXTRACT TO NOTE** should be placed immediately below it in stark white, extra-large, bold typography.
- **Visual/Icon:** Place the official Amplenote logo/icon in the bottom right corner of the thumbnail.

### Description

```text
✂️ COMPLETE GUIDE TO THE EXTRACT TO NOTE PLUGIN FOR AMPLENOTE

A straightforward, fact-based walkthrough of the Extract to Note plugin (v0.0.18) for Amplenote. In this video, we walk through how to highlight paragraphs or bullet lists in any note and extract them either to the top of another note or directly beneath a specific heading—without overwriting existing notes or tasks, and while leaving a clean, dated bidirectional link trail behind.

Whether you are refactoring long meeting notes, organizing research snippets, or moving action items under dedicated project headings, Extract to Note keeps both your source and destination notes cleanly connected.

🔗 ESSENTIAL LINKS & RESOURCES
* Install Plugin (Amplenote Directory): https://www.amplenote.com/plugins/JRm6xBYBTDYLRx3NzTJ1GBvp
* GitHub Repo: https://github.com/krishnakanthb13/anp-05-extract-to-note
* Try Amplenote (Sign Up): https://www.amplenote.com/signup?ref=7JGSMI4H0
* Explore My Amplenote Plugins: https://krishnakanthb13.github.io/A/
* Alternative Plugins Page: https://public.amplenote.com/Y3dy91/krishna-plugins
* Browse Official Amplenote Plugins: https://www.amplenote.com/plugins
* Support My Work & Development: https://krishnakanthb13.github.io/S/

🕒 VIDEO TIMESTAMPS
0:00 - Introduction & Overview
0:36 - Zero-Config Setup (No Settings Required)
0:55 - Feature 1: Extract to Top of Note ("Note" Option)
2:05 - Feature 2: Extract Directly Under a Header ("Header" Option)
3:25 - Bullet Lists, Same-Note Extraction & Built-In Safeguards
4:27 - Wrap-Up & Resources

📋 FEATURE BREAKDOWN

EXTRACT TO TOP OF NOTE (NOTE OPTION)
* Quick Destination Picker: Highlight any text or bullet list, select "Note" from the selection menu, and pick any destination note.
* Formatted Attribution Block: Inserts the highlighted content at the top of the destination note wrapped in horizontal dividers with a dated link back to the source note.
* Bidirectional Source Link: Replaces your original selection with a dated "TO:" link pointing to the destination note.

EXTRACT UNDER A HEADER (HEADER OPTION)
* Two-Step Guided Picker: Select "Header" from the selection menu, choose your destination note, click "Next", and pick any heading from that note's header dropdown.
* Non-Destructive Insertion: Pastes the extracted block directly beneath your chosen heading while keeping all existing text, tasks, and subsections underneath intact.
* Duplicate Header Clarity: Automatically numbers repeated heading names in the dropdown and alerts you cleanly if a destination note has no headers yet.

SMART WORKFLOW & SAFEGUARDS
* Works With Paragraphs & Bullet Lists: Reliably extracts and replaces both plain paragraphs and multi-item bullet lists, including nested lists.
* Same-Note Support: Extract content to the top of—or under a different header inside—the very same note without duplicating your selection.
* Duplicate-Extraction Guard: Prevents accidentally inserting the exact same selection twice into the same note, while still allowing different selections from the same source note.
* Cancel & Size Safety: Cancelling any prompt or selecting blank space leaves your notes untouched, and oversized selections alert you before any changes are made.

#Amplenote #PKM #NoteTaking #ProductivityTools #KnowledgeManagement #Markdown #OpenSource
```

---

## 2. Gemini 3.8 Flash TTS Director Prompt

Use this complete prompt block directly in **Google AI Studio** (Speech / Audio generation workspace) or via the **Gemini API** using `gemini-3.8-flash-tts` or `gemini-3.8-flash-lite-tts`:

```text
AUDIO PROFILE:
Voice: Professional, friendly software developer and educator.
Accent: Clear, neutral American accent.
Pacing: Calm, articulate, conversational cadence with deliberate breathing room between sections.

SCENE:
Setting: Quiet recording studio, close-mic screencast narration with clean room tone and zero echo.

DIRECTOR'S NOTES:
Keep delivery conversational and strictly factual without hype or exaggeration.
Respect angle-bracket pause tags naturally (<long pause> for ~1.5–2.0 seconds between sections).
Enunciate acronyms and labels clearly without rushing.
Do not read punctuation or formatting symbols aloud.

TRANSCRIPT:
[warmly] Hello everyone! In this video, we're doing a complete walkthrough of the Extract to Note plugin for Amplenote. If you ever take long meeting notes or research dumps and want to pull a section out into another note -- without losing track of where it came from or where it went -- this plugin handles that in seconds. Available via the Amplenote Plugin Marketplace, Extract to Note lets you extract highlighted text or bullet points either to the top of another note, or directly underneath any specific header in that note, while leaving dated links in both places.

<long pause>

[clear enunciate] First, let's check configuration and settings. The good news here is that Extract to Note is completely zero-config. There are no plugin settings you need to fill out or manage. Once the plugin is enabled on your account, both extraction options appear automatically whenever you highlight text in a note.

<long pause>

[confident] Moving on to our first option, let's look at extracting to the top of a note. Start by highlighting any paragraph or bullet list in your active note, and open the selection menu. You will see two concise options under Extract to Note: "Note", and "Header". Click "Note". A dialog titled "Extract your selection to a New Note! Formatted!" appears with a searchable note picker. Start typing the name of your destination note and select it. If you change your mind and cancel the dialog, nothing is modified and your note stays untouched.

Once you confirm the note, the plugin inserts your selected content at the very top of that destination note, wrapped between horizontal dividers with a blockquote showing which note it came from and the exact date and time it was extracted. Back in your original note, your highlighted text is replaced with a concise "TO:" line linking directly to the destination note along with the formatted timestamp. To recap the Note option: highlight your text, pick "Note", choose a destination note, and your formatted content lands at the top of that note with dated links in both directions.

<long pause>

[clear enunciate] Now let's look at the second option: extracting directly under a specific header. Highlight your text or bullet points, open the selection menu, and choose "Header". First, a prompt titled "Extract your selection under a Header!" asks you to pick your destination note, with a "Next" button at the bottom. Select the destination note and click "Next".

A second prompt then opens with a dropdown listing every heading inside that destination note, prefixed by its heading level so you can easily tell top-level headings from subheadings. If the note happens to have two headings with the same name, the dropdown numbers them so you pick the exact one you want. And if the note doesn't have any headings at all, an alert lets you know right away and exits without changing anything.

Once you select your header and confirm, the plugin places the extracted block immediately below that heading -- while keeping every existing paragraph, task, or subsection underneath that heading completely intact. Just like before, your original selection is replaced with a dated link pointing to the destination note. To recap the Header option: highlight your content, pick "Header", select the note and click "Next", choose your target heading, and your text is tucked neatly right below that header without disturbing existing content.

<long pause>

[thoughtful] Finally, let's cover a few helpful workflow details and built-in safeguards. First, both options work reliably whether you highlight plain paragraphs or multi-item bullet lists, including nested bullets. Second, you can even target the very same note you're currently editing -- either sending a selection to the top of the note, or moving it beneath another heading in the same note -- without creating duplicate copies of your selection.

Third, the plugin includes a duplicate-extraction check. If you accidentally run the same extraction for the exact same content into the same note a second time, it alerts you and skips inserting a duplicate block, while still letting you extract different selections from that note. And finally, whitespace-only selections are ignored, oversized selections trigger a clear warning before making edits, and your existing completed or hidden tasks in the destination note remain untouched.

<long pause>

[warmly] That covers everything in the Extract to Note plugin for Amplenote. You can check out the source code, documentation, and release notes via the link in the description below, and browse more plugins on the Amplenote Plugin Marketplace. Thanks for watching!
```

---

## 3. Walkthrough Script (Fact-Based & User-Focused)

### **Introduction**
> **Speaker**: "Hello everyone! In this video, we're doing a complete walkthrough of the **Extract to Note** plugin for Amplenote. If you ever take long meeting notes or research dumps and want to pull a section out into another note—without losing track of where it came from or where it went—this plugin handles that in seconds. Available via the Amplenote Plugin Marketplace, Extract to Note lets you extract highlighted text or bullet points either to the top of another note, or directly underneath any specific header in that note, while leaving dated links in both places."

---

### **Section 1: Settings & Configuration**
> **Speaker**: "First, let's check configuration and settings. The good news here is that Extract to Note is completely **zero-config**. There are no plugin settings you need to fill out or manage. Once the plugin is enabled on your account, both extraction options appear automatically whenever you highlight text in a note."

---

### **Section 2: Feature 1 — Extract to Top of Note (`Note` Option)**
> **Speaker**: "Moving on to our first option, let's look at extracting to the top of a note. Start by highlighting any paragraph or bullet list in your active note, and open the selection menu. You will see two concise options under Extract to Note: **Note**, and **Header**.
>
> Click **Note**. A dialog titled *Extract your selection to a New Note! Formatted!* appears with a searchable note picker. Start typing the name of your destination note and select it. If you change your mind and cancel the dialog, nothing is modified and your note stays untouched.
>
> Once you confirm the note, the plugin inserts your selected content at the very top of that destination note, wrapped between horizontal dividers with a blockquote showing which note it came from and the exact date and time it was extracted. Back in your original note, your highlighted text is replaced with a concise `TO:` line linking directly to the destination note along with the formatted timestamp.
>
> **TL;DR — `Note` Option:**
> - Highlight any paragraph or bullet list and pick **Note**.
> - Choose the destination note from the picker.
> - Your formatted selection lands at the top of the destination note, and your original selection becomes a dated `TO:` backlink."

---

### **Section 3: Feature 2 — Extract Directly Under a Header (`Header` Option)**
> **Speaker**: "Now let's look at the second option: extracting directly under a specific header. Highlight your text or bullet points, open the selection menu, and choose **Header**.
>
> First, a prompt titled *Extract your selection under a Header!* asks you to pick your destination note, with a **Next** button at the bottom. Select the destination note and click **Next**.
>
> A second prompt then opens with a dropdown listing every heading inside that destination note, prefixed by its heading level (`#`, `##`, `###`) so you can easily tell top-level headings from subheadings. If the note happens to have two headings with the same name, the dropdown numbers them (`(1)`, `(2)`) so you pick the exact one you want. And if the note doesn't have any headings at all, an alert lets you know right away and exits without changing anything.
>
> Once you select your header and confirm, the plugin places the extracted block immediately below that heading—while keeping every existing paragraph, task, or subsection underneath that heading completely intact. Just like before, your original selection is replaced with a dated link pointing to the destination note.
>
> **TL;DR — `Header` Option:**
> - Highlight your content and pick **Header**.
> - Choose the destination note and click **Next**.
> - Pick any heading from the dropdown to insert the extracted block right underneath it without disturbing existing content."

---

### **Section 4: Bullet Lists, Same-Note Extraction & Built-In Safeguards**
> **Speaker**: "Finally, let's cover a few helpful workflow details and built-in safeguards:
> - **Paragraphs & Bullet Lists**: Both options work reliably whether you highlight plain paragraphs or multi-item bullet lists, including nested bullets.
> - **Same-Note Support**: You can even target the very same note you're currently editing—either sending a selection to the top of the note, or moving it beneath another heading in the same note—without creating duplicate copies of your selection.
> - **Duplicate-Extraction Guard**: If you accidentally run the same extraction for the exact same content into the same note a second time, it alerts you and skips inserting a duplicate block, while still letting you extract different selections from that note.
> - **Safety & Task Preservation**: Whitespace-only selections are ignored, oversized selections trigger a clear warning before making edits, and your existing completed or hidden tasks in the destination note remain untouched."

---

### **Conclusion**
> **Speaker**: "That covers everything in the Extract to Note plugin for Amplenote. You can check out the source code, documentation, and release notes via the link in the description below, and browse more plugins on the Amplenote Plugin Marketplace. Thanks for watching!"

---

## 4. Maintainer Code Walkthrough (Separate Developer Video)

*(Dedicated strictly to contributors and maintainers working on `anp-05-extract-to-note`.)*

1. **Project Layout & Entry Point (`extract-to-note.js`)**:
   - Thin entry exporting `replaceText: { Note: handleExtractToNote, Header: handleExtractToNoteUnderHeader }`—intentionally concise keys so Amplenote's prefixed selection menu does not truncate them.
2. **Modular `lib/` Architecture**:
   - `lib/constants.js`: Prompt configs, URL base, `DATE_FORMAT_OPTIONS` (omitting `timeZoneName` so no `GMT`/`UTC` offset leaks), `NOTE_WRITE_OPTIONS` (`includeCompletedTasks` + `includeHiddenTasks`), and 100k/200k write limits.
   - `lib/amplenoteApi.js`: Validated `try/catch` boundary around `app.findNote`, `app.prompt` (with array/null normalization), `app.getNoteSections`, `app.getNoteContent`, `app.insertNoteContent`, `app.replaceNoteContent`, `app.context.replaceSelection`, and `app.alert`.
   - `lib/formatting.js`: Pure helpers with zero `app.*` calls—title escaping (`escapeMarkdownLinkText`), fence-aware heading scanning (`buildCodeFenceMask`, ATX / indented ATX / `===` setext headings), header splicing (`insertContentUnderHeader`), top-prepending (`prependExtractedContent`), duplicate provenance checking (`containsProvenanceLine`), and unique multi-bullet matching (`replaceUniqueSelectionInMarkdown` preserving relative indentation and `*`/`-`/`+` markers).
   - `lib/extractToNote.js`: Orchestrates cross-note destination-first writes (aborting on `replaceNoteContent` returning `false` before mutating source), 3-tier `applySourceReplacement` fallback (`replaceSelection` → `replaceUniqueSelectionInMarkdown` + `replaceNoteContent` → `replaceText` return string), and single-pass atomic rewrites for same-note `Note` and `Header` extractions.
3. **Build & Test Pipeline**:
   - Bundled with `node esbuild.js 05` (`npm run build -- 05`) into an IIFE at `build/extract-to-note.compiled.js`.
   - Verified with Prettier, ESLint, `npm audit`, and 5 Jest suites (95 unit & regression tests) under `test/`.
