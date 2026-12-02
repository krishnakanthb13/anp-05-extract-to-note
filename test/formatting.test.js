import { jest } from "@jest/globals";
import {
    getNoteDisplayName,
    buildNoteLink,
    formatExtractionDate,
    buildExtractedContent,
    buildReplacementText,
    extractHeadingSections,
    buildHeaderSelectOptions,
    insertContentUnderHeader,
    replaceUniqueSelectionInMarkdown,
} from "../lib/formatting.js";

describe("buildNoteLink — Happy Path", () => {
    it("builds an Amplenote markdown link from a note handle", () => {
        const result = buildNoteLink({ name: "Project Notes", uuid: "abc-123" });
        expect(result).toBe("[Project Notes](https://www.amplenote.com/notes/abc-123)");
    });
});

describe("buildNoteLink — Edge Cases", () => {
    it("falls back to Untitled Note when note name is missing, blank, or non-string", () => {
        expect(buildNoteLink({ uuid: "abc-123" })).toBe(
            "[Untitled Note](https://www.amplenote.com/notes/abc-123)"
        );
        expect(buildNoteLink({ name: "   ", uuid: "abc-123" })).toBe(
            "[Untitled Note](https://www.amplenote.com/notes/abc-123)"
        );
        expect(buildNoteLink({ name: null, uuid: "abc-123" })).toBe(
            "[Untitled Note](https://www.amplenote.com/notes/abc-123)"
        );
    });
});

describe("buildNoteLink — Error Handling", () => {
    it("throws when note is missing or uuid is invalid", () => {
        expect(() => buildNoteLink(null)).toThrow("missing or invalid note uuid");
        expect(() => buildNoteLink(undefined)).toThrow("missing or invalid note uuid");
        expect(() => buildNoteLink({ name: "No UUID" })).toThrow("missing or invalid note uuid");
        expect(() => buildNoteLink({ name: "Empty UUID", uuid: "" })).toThrow(
            "missing or invalid note uuid"
        );
        expect(() => buildNoteLink({ name: "Numeric UUID", uuid: 42 })).toThrow(
            "missing or invalid note uuid"
        );
    });
});

describe("formatExtractionDate — Happy Path & Regression", () => {
    it("formats a valid Date cleanly without trailing timezone offset artifacts", () => {
        const date = new Date("2026-12-02T12:30:45.000Z");
        const formatted = formatExtractionDate(date);
        expect(formatted).toMatch(/^[A-Z][a-z]{2}, [A-Z][a-z]{2} \d{1,2}, 2026, \d{2}:\d{2}:\d{2}$/);
        expect(formatted).not.toMatch(/GMT|UTC/);
    });

    it("strips comma-prefixed trailing 3-letter timezone abbreviation if present", () => {
        const date = new Date("2026-12-02T12:30:45.000Z");
        const spy = jest
            .spyOn(date, "toLocaleString")
            .mockReturnValue("Wed, Dec 2, 2026, 12:30:45, UTC");

        expect(formatExtractionDate(date)).toBe("Wed, Dec 2, 2026, 12:30:45");
        spy.mockRestore();
    });
});

describe("formatExtractionDate — Error Handling", () => {
    it("throws when date is not a valid Date instance", () => {
        expect(() => formatExtractionDate(null)).toThrow("expected a valid Date instance");
        expect(() => formatExtractionDate("2026-12-02")).toThrow("expected a valid Date instance");
        expect(() => formatExtractionDate(new Date("not-a-date"))).toThrow(
            "expected a valid Date instance"
        );
    });
});

describe("buildExtractedContent — Happy Path", () => {
    it("wraps extracted text with horizontal rules and formatted timestamp attribution", () => {
        const date = new Date("2026-12-02T12:30:45.000Z");
        const expectedDateStr = formatExtractionDate(date);
        const srcLink = "[Source](https://www.amplenote.com/notes/src-1)";
        const output = buildExtractedContent(srcLink, "Important **selection**", date);

        expect(output).toBe(`
---
> Below Data was Extracted here From: ${srcLink} on - *${expectedDateStr}*.

Important **selection**

---

`);
    });

    it("accepts a pre-formatted timestamp string", () => {
        const srcLink = "[Source](https://www.amplenote.com/notes/src-1)";
        const output = buildExtractedContent(srcLink, "Text", "Wed, Dec 2, 2026, 12:30:45");
        expect(output).toContain("on - *Wed, Dec 2, 2026, 12:30:45*.");
    });
});

describe("buildExtractedContent — Edge Cases", () => {
    it("accepts an empty string for extracted text", () => {
        const srcLink = "[Source](https://www.amplenote.com/notes/src-1)";
        const output = buildExtractedContent(srcLink, "", "Wed, Dec 2, 2026, 12:30:45");

        expect(output).toContain(`From: ${srcLink} on - *Wed, Dec 2, 2026, 12:30:45*.`);
        expect(output).toContain("---");
    });
});

describe("buildExtractedContent — Error Handling", () => {
    it("throws on invalid source link, text, or date", () => {
        const date = new Date("2026-12-02T12:30:45.000Z");
        expect(() => buildExtractedContent("", "text", date)).toThrow(
            "missing source note link"
        );
        expect(() => buildExtractedContent("[S](u)", null, date)).toThrow(
            "extracted text must be a string"
        );
        expect(() => buildExtractedContent("[S](u)", "text", new Date("bad"))).toThrow(
            "expected a valid Date instance"
        );
    });
});

describe("buildReplacementText — Happy Path", () => {
    it("builds the replacement link line with formatted timestamp", () => {
        const destLink = "[Target](https://www.amplenote.com/notes/dest-1)";
        expect(buildReplacementText(destLink, "Wed, Dec 2, 2026, 12:30:45")).toBe(
            "TO: [Target](https://www.amplenote.com/notes/dest-1) and Data was Extracted on *Wed, Dec 2, 2026, 12:30:45*."
        );
    });
});

describe("buildReplacementText — Error Handling", () => {
    it("throws when destination link or formatted date is missing", () => {
        expect(() => buildReplacementText("", "Wed, Dec 2, 2026")).toThrow(
            "missing destination note link"
        );
        expect(() => buildReplacementText("[D](u)", "")).toThrow("missing formatted date");
    });
});

describe("extractHeadingSections & buildHeaderSelectOptions", () => {
    it("filters out null-heading sections and assigns 0-based heading ordinals", () => {
        const sections = [
            { heading: null, index: 0 },
            { heading: { text: "Overview", level: 1 }, index: 1 },
            { heading: null, index: 2 },
            { heading: { text: "Tasks", level: 2 }, index: 3 },
        ];

        expect(extractHeadingSections(sections)).toEqual([
            { section: { heading: { text: "Overview", level: 1 }, index: 1 }, ordinal: 0 },
            { section: { heading: { text: "Tasks", level: 2 }, index: 3 }, ordinal: 1 },
        ]);
        expect(extractHeadingSections(null)).toEqual([]);
    });

    it("formats dropdown labels with heading level hashes and disambiguates duplicates", () => {
        const entries = [
            { section: { heading: { text: "Notes", level: 2 } }, ordinal: 0 },
            { section: { heading: { text: "Summary", level: 1 } }, ordinal: 1 },
            { section: { heading: { text: "Notes", level: 2 } }, ordinal: 2 },
        ];

        expect(buildHeaderSelectOptions(entries)).toEqual([
            { label: "## Notes (1)", value: "0" },
            { label: "# Summary", value: "1" },
            { label: "## Notes (2)", value: "2" },
        ]);
        expect(buildHeaderSelectOptions(null)).toEqual([]);
    });
});

describe("insertContentUnderHeader — Happy Path", () => {
    it("inserts extracted block immediately below the target header without altering existing content", () => {
        const markdown = [
            "# Intro",
            "Intro paragraph",
            "## Target Section",
            "- [ ] Existing task <!-- {\"uuid\":\"t1\"} -->",
            "Existing detail line",
            "---",
            "After rule inside section",
            "## Later Section",
            "Untouched footer",
        ].join("\n");

        const block = "\n---\n> Below Data\n\nMoved text\n\n---\n\n";
        const updated = insertContentUnderHeader(
            markdown,
            { text: "Target Section", level: 2 },
            1,
            block
        );

        expect(updated).toBe(
            [
                "# Intro",
                "Intro paragraph",
                "## Target Section",
                "",
                "---\n> Below Data\n\nMoved text\n\n---",
                "",
                "- [ ] Existing task <!-- {\"uuid\":\"t1\"} -->",
                "Existing detail line",
                "---",
                "After rule inside section",
                "## Later Section",
                "Untouched footer",
            ].join("\n")
        );
    });
});

describe("insertContentUnderHeader — Edge Cases", () => {
    it("does not double blank lines when a blank line already follows the header", () => {
        const markdown = "# Notes\n\nExisting note body";
        const updated = insertContentUnderHeader(
            markdown,
            { text: "Notes", level: 1 },
            0,
            "---\nExtracted\n---"
        );

        expect(updated).toBe("# Notes\n\n---\nExtracted\n---\n\nExisting note body");
    });

    it("handles a header at the very end of the note", () => {
        const markdown = "# Empty Section";
        const updated = insertContentUnderHeader(
            markdown,
            { text: "Empty Section", level: 1 },
            0,
            "---\nExtracted\n---"
        );

        expect(updated).toBe("# Empty Section\n\n---\nExtracted\n---");
    });

    it("targets the exact duplicate header by ordinal and skips headings inside code fences", () => {
        const markdown = [
            "```bash",
            "## Notes",
            "```",
            "## Notes",
            "First notes",
            "## Notes <!-- {\"collapsed\": true} -->",
            "Second notes",
        ].join("\n");

        const updated = insertContentUnderHeader(
            markdown,
            { text: "Notes", level: 2 },
            1,
            "Inserted here"
        );

        expect(updated).toBe(
            [
                "```bash",
                "## Notes",
                "```",
                "## Notes",
                "First notes",
                "## Notes <!-- {\"collapsed\": true} -->",
                "",
                "Inserted here",
                "",
                "Second notes",
            ].join("\n")
        );
    });

    it("preserves CRLF line endings", () => {
        const markdown = "# Header\r\nExisting line";
        const updated = insertContentUnderHeader(
            markdown,
            { text: "Header", level: 1 },
            0,
            "Line 1\nLine 2"
        );

        expect(updated).toBe("# Header\r\n\r\nLine 1\r\nLine 2\r\n\r\nExisting line");
    });

    it("matches headings containing inline markdown formatting or links", () => {
        const markdown = "## **Key** [Notes](https://example.com)\nExisting body";
        const updated = insertContentUnderHeader(
            markdown,
            { text: "Key Notes", level: 2 },
            0,
            "Inserted item"
        );

        expect(updated).toBe(
            "## **Key** [Notes](https://example.com)\n\nInserted item\n\nExisting body"
        );
    });
});

describe("insertContentUnderHeader — Error Handling", () => {
    it("throws on invalid inputs or missing target header", () => {
        expect(() => insertContentUnderHeader(null, { text: "H" }, 0, "x")).toThrow(
            "destination note content must be a string"
        );
        expect(() => insertContentUnderHeader("# H", null, 0, "x")).toThrow(
            "missing target heading metadata"
        );
        expect(() => insertContentUnderHeader("# H", { text: "H" }, -1, "x")).toThrow(
            "invalid heading ordinal"
        );
        expect(() => insertContentUnderHeader("# H", { text: "H" }, 0, null)).toThrow(
            "content to insert must be a string"
        );
        expect(() => insertContentUnderHeader("# Other", { text: "Missing", level: 1 }, 0, "x")).toThrow(
            'Could not locate header "Missing"'
        );
    });
});

describe("replaceUniqueSelectionInMarkdown", () => {
    it("replaces a unique multi-bullet selection in source note markdown", () => {
        const markdown = "# Daily\n\n- Bullet one\n- Bullet two\n\nFooter";
        const result = replaceUniqueSelectionInMarkdown(
            markdown,
            "- Bullet one\n- Bullet two",
            "TO: [Archive](https://www.amplenote.com/notes/a1) and Data was Extracted on *Wed*."
        );

        expect(result).toEqual({
            updatedMarkdown:
                "# Daily\n\nTO: [Archive](https://www.amplenote.com/notes/a1) and Data was Extracted on *Wed*.\n\nFooter",
            replaced: true,
        });
    });

    it("matches across differing bullet markers (* vs -) and preserves nested indentation", () => {
        const markdown = "- Parent\n  * Child A\n  * Child B\n- Sibling";
        const result = replaceUniqueSelectionInMarkdown(
            markdown,
            "- Child A\n- Child B",
            "TO: [Dest](u)"
        );

        expect(result).toEqual({
            updatedMarkdown: "- Parent\n  - TO: [Dest](u)\n- Sibling",
            replaced: true,
        });
    });

    it("returns replaced false when selection appears multiple times or is missing", () => {
        const duplicateMd = "- Repeat\n- Repeat";
        expect(replaceUniqueSelectionInMarkdown(duplicateMd, "- Repeat", "TO: [D](u)")).toEqual({
            updatedMarkdown: duplicateMd,
            replaced: false,
        });

        expect(replaceUniqueSelectionInMarkdown("# Note", "- Missing", "TO: [D](u)")).toEqual({
            updatedMarkdown: "# Note",
            replaced: false,
        });
    });

    it("does not match nested bullets against flat bullets of different relative indentation", () => {
        const flatMd = "- Parent\n- Child";
        expect(
            replaceUniqueSelectionInMarkdown(flatMd, "- Parent\n  - Child", "TO: [D](u)")
        ).toEqual({
            updatedMarkdown: flatMd,
            replaced: false,
        });
    });
});

describe("getNoteDisplayName", () => {
    it("returns non-empty note names and falls back to Untitled Note for blank or null values", () => {
        expect(getNoteDisplayName("My Note")).toBe("My Note");
        expect(getNoteDisplayName("")).toBe("Untitled Note");
        expect(getNoteDisplayName("   ")).toBe("Untitled Note");
        expect(getNoteDisplayName(null)).toBe("Untitled Note");
    });
});
