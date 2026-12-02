import { jest } from "@jest/globals";
import {
    buildNoteLink,
    formatExtractionDate,
    buildExtractedContent,
    buildReplacementText,
} from "../lib/formatting.js";

describe("buildNoteLink — Happy Path", () => {
    it("builds an Amplenote markdown link from a note handle", () => {
        const result = buildNoteLink({ name: "Project Notes", uuid: "abc-123" });
        expect(result).toBe("[Project Notes](https://www.amplenote.com/notes/abc-123)");
    });
});

describe("buildNoteLink — Edge Cases", () => {
    it("falls back to empty title when note name is missing or non-string", () => {
        expect(buildNoteLink({ uuid: "abc-123" })).toBe(
            "[](https://www.amplenote.com/notes/abc-123)"
        );
        expect(buildNoteLink({ name: null, uuid: "abc-123" })).toBe(
            "[](https://www.amplenote.com/notes/abc-123)"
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
    it("formats a valid Date using en-US locale options", () => {
        const date = new Date("2026-12-02T12:30:45.000Z");
        const formatted = formatExtractionDate(date);
        expect(typeof formatted).toBe("string");
        expect(formatted.length).toBeGreaterThan(0);
        expect(formatted).toMatch(/2026/);
    });

    it("strips comma-prefixed trailing 3-letter timezone abbreviation from toLocaleString output", () => {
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
    it("wraps extracted text with horizontal rules and attribution blockquote", () => {
        const date = new Date("2026-12-02T12:30:45.000Z");
        const srcLink = "[Source](https://www.amplenote.com/notes/src-1)";
        const output = buildExtractedContent(srcLink, "Important **selection**", date);

        expect(output).toBe(`
---
> Below Data was Extracted here From: ${srcLink} on - *${date}*.

Important **selection**

---

`);
    });
});

describe("buildExtractedContent — Edge Cases", () => {
    it("accepts an empty string for extracted text", () => {
        const date = new Date("2026-12-02T12:30:45.000Z");
        const srcLink = "[Source](https://www.amplenote.com/notes/src-1)";
        const output = buildExtractedContent(srcLink, "", date);

        expect(output).toContain(`From: ${srcLink} on - *${date}*.`);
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
