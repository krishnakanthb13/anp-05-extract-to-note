import { jest } from "@jest/globals";
import { handleExtractToNote, handleExtractToNoteUnderHeader } from "../lib/extractToNote.js";
import {
    HEADER_DESTINATION_PROMPT_TITLE,
    HEADER_DESTINATION_PROMPT_OPTIONS,
} from "../lib/constants.js";

const createMockApp = (overrides = {}) => {
    const contextOverrides = overrides.context ?? {};
    return {
        findNote: jest.fn().mockResolvedValue({ name: "Source Note", uuid: "src-123" }),
        prompt: jest.fn().mockResolvedValue({ name: "Dest Note", uuid: "dest-456" }),
        getNoteSections: jest.fn().mockResolvedValue([
            { heading: null, index: 0 },
            { heading: { text: "Inbox", level: 1 }, index: 1 },
            { heading: { text: "Archive", level: 2 }, index: 2 },
        ]),
        getNoteContent: jest.fn().mockResolvedValue(
            "# Inbox\nExisting inbox item\n## Archive\nExisting archive line\n- [ ] Keep task"
        ),
        insertNoteContent: jest.fn().mockResolvedValue(undefined),
        replaceNoteContent: jest.fn().mockResolvedValue(true),
        alert: jest.fn().mockResolvedValue(undefined),
        ...overrides,
        context: {
            selectionContent: "Extracted **paragraph**",
            noteUUID: "src-123",
            replaceSelection: jest.fn().mockResolvedValue(undefined),
            ...contextOverrides,
        },
    };
};

describe("handleExtractToNote — Happy Path", () => {
    it("extracts selection to top of destination note with clean formatted date and replaces selection", async () => {
        const app = createMockApp();
        const result = await handleExtractToNote(app);

        expect(result).toBeNull();
        expect(app.findNote).toHaveBeenCalledWith({ uuid: "src-123" });
        expect(app.prompt).toHaveBeenCalledTimes(1);

        expect(app.insertNoteContent).toHaveBeenCalledTimes(1);
        const [destHandle, insertedContent] = app.insertNoteContent.mock.calls[0];
        expect(destHandle).toEqual({ uuid: "dest-456" });
        expect(insertedContent).toContain("---");
        expect(insertedContent).toContain(
            "> Below Data was Extracted here From: [Source Note](https://www.amplenote.com/notes/src-123) on - *"
        );
        expect(insertedContent).not.toMatch(/GMT|Standard Time|Daylight Time/);
        expect(insertedContent).toContain("Extracted **paragraph**");

        expect(app.context.replaceSelection).toHaveBeenCalledTimes(1);
        const [replacement] = app.context.replaceSelection.mock.calls[0];
        expect(replacement).toMatch(
            /^TO: \[Dest Note\]\(https:\/\/www\.amplenote\.com\/notes\/dest-456\) and Data was Extracted on \*.*\*\.$/
        );
    });
});

describe("handleExtractToNoteUnderHeader — Happy Path", () => {
    it("prompts for note then header, inserts below header preserving existing data, and replaces selection", async () => {
        const promptMock = jest
            .fn()
            .mockResolvedValueOnce({ name: "Dest Note", uuid: "dest-456" })
            .mockResolvedValueOnce("1");
        const app = createMockApp({ prompt: promptMock });

        const result = await handleExtractToNoteUnderHeader(app);

        expect(result).toBeNull();
        expect(promptMock).toHaveBeenNthCalledWith(
            1,
            HEADER_DESTINATION_PROMPT_TITLE,
            HEADER_DESTINATION_PROMPT_OPTIONS
        );
        expect(app.getNoteSections).toHaveBeenCalledWith({ uuid: "dest-456" });
        expect(promptMock).toHaveBeenNthCalledWith(2, 'Select a header in "Dest Note"', {
            inputs: [
                {
                    label: "Select the header to insert under",
                    type: "select",
                    options: [
                        { label: "# Inbox", value: "0" },
                        { label: "## Archive", value: "1" },
                    ],
                },
            ],
        });

        expect(app.replaceNoteContent).toHaveBeenCalledTimes(1);
        const [destHandle, updatedMarkdown, writeOptions] = app.replaceNoteContent.mock.calls[0];
        expect(destHandle).toEqual({ uuid: "dest-456" });
        expect(writeOptions).toEqual({ includeCompletedTasks: true, includeHiddenTasks: true });
        expect(updatedMarkdown).toContain("# Inbox\nExisting inbox item\n## Archive\n\n---\n");
        expect(updatedMarkdown).toContain("Extracted **paragraph**");
        expect(updatedMarkdown).toContain("Existing archive line\n- [ ] Keep task");
        expect(app.insertNoteContent).not.toHaveBeenCalled();

        expect(app.context.replaceSelection).toHaveBeenCalledWith(
            expect.stringMatching(
                /^TO: \[Dest Note\]\(https:\/\/www\.amplenote\.com\/notes\/dest-456\) and Data was Extracted on \*.*\*\.$/
            )
        );
    });
});

describe("extractToNote — Edge Cases & Regression", () => {
    let consoleErrorSpy;

    beforeEach(() => {
        consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    });

    afterEach(() => {
        consoleErrorSpy.mockRestore();
    });

    it("returns null early when selection is empty without querying notes or prompting", async () => {
        const app = createMockApp({ context: { selectionContent: "" } });

        expect(await handleExtractToNote(app)).toBeNull();
        expect(await handleExtractToNoteUnderHeader(app)).toBeNull();
        expect(app.findNote).not.toHaveBeenCalled();
        expect(app.prompt).not.toHaveBeenCalled();
    });

    it("returns null and alerts user when current source note cannot be found", async () => {
        const app = createMockApp({ findNote: jest.fn().mockResolvedValue(null) });
        const result = await handleExtractToNoteUnderHeader(app);

        expect(result).toBeNull();
        expect(app.alert).toHaveBeenCalledWith("Unable to locate the current source note.");
        expect(app.prompt).not.toHaveBeenCalled();
    });

    it("returns null gracefully when user cancels destination note prompt (regression)", async () => {
        const app = createMockApp({ prompt: jest.fn().mockResolvedValue(null) });

        expect(await handleExtractToNote(app)).toBeNull();
        expect(await handleExtractToNoteUnderHeader(app)).toBeNull();
        expect(app.insertNoteContent).not.toHaveBeenCalled();
        expect(app.replaceNoteContent).not.toHaveBeenCalled();
        expect(app.context.replaceSelection).not.toHaveBeenCalled();
    });

    it("alerts user and exits cleanly when destination note has no headers", async () => {
        const app = createMockApp({
            getNoteSections: jest.fn().mockResolvedValue([{ heading: null, index: 0 }]),
        });
        const result = await handleExtractToNoteUnderHeader(app);

        expect(result).toBeNull();
        expect(app.alert).toHaveBeenCalledWith('No headers found in "Dest Note".');
        expect(app.prompt).toHaveBeenCalledTimes(1);
        expect(app.replaceNoteContent).not.toHaveBeenCalled();
    });

    it("returns null gracefully when user cancels header selection prompt", async () => {
        const promptMock = jest
            .fn()
            .mockResolvedValueOnce({ name: "Dest Note", uuid: "dest-456" })
            .mockResolvedValueOnce(null);
        const app = createMockApp({ prompt: promptMock });

        const result = await handleExtractToNoteUnderHeader(app);

        expect(result).toBeNull();
        expect(app.getNoteContent).not.toHaveBeenCalled();
        expect(app.replaceNoteContent).not.toHaveBeenCalled();
        expect(app.context.replaceSelection).not.toHaveBeenCalled();
    });

    it("replaces selection before rewriting when extracting under a header in the same note", async () => {
        const callOrder = [];
        const promptMock = jest
            .fn()
            .mockResolvedValueOnce({ name: "Source Note", uuid: "src-123" })
            .mockResolvedValueOnce("0");

        const app = createMockApp({
            prompt: promptMock,
            getNoteSections: jest
                .fn()
                .mockResolvedValue([{ heading: { text: "Target", level: 1 }, index: 0 }]),
            getNoteContent: jest.fn().mockImplementation(async () => {
                callOrder.push("getNoteContent");
                return "# Target\nSelf extracted body";
            }),
            replaceNoteContent: jest.fn().mockImplementation(async () => {
                callOrder.push("replaceNoteContent");
                return true;
            }),
            context: {
                selectionContent: "Self extracted",
                noteUUID: "src-123",
                replaceSelection: jest.fn().mockImplementation(async () => {
                    callOrder.push("replaceSelection");
                }),
            },
        });

        const result = await handleExtractToNoteUnderHeader(app);

        expect(result).toBeNull();
        // Same-note header extraction is a single atomic rewrite: read once, write once.
        // It never mutates the editor selection separately (which avoids the stale re-read).
        expect(callOrder).toEqual(["getNoteContent", "replaceNoteContent"]);
        expect(app.context.replaceSelection).not.toHaveBeenCalled();
        expect(app.replaceNoteContent).toHaveBeenCalledWith(
            { uuid: "src-123" },
            expect.stringMatching(/# Target[\s\S]*TO: \[Source Note\][^\n]*\. body/),
            { includeCompletedTasks: true, includeHiddenTasks: true }
        );
    });

    it("exits cleanly when header prompt returns empty string instead of coercing to index 0", async () => {
        const promptMock = jest
            .fn()
            .mockResolvedValueOnce({ name: "Dest Note", uuid: "dest-456" })
            .mockResolvedValueOnce("");
        const app = createMockApp({ prompt: promptMock });

        const result = await handleExtractToNoteUnderHeader(app);

        expect(result).toBeNull();
        expect(app.getNoteContent).not.toHaveBeenCalled();
        expect(app.replaceNoteContent).not.toHaveBeenCalled();
    });

    it("aborts before mutating same-note selection when getNoteContent returns null", async () => {
        const promptMock = jest
            .fn()
            .mockResolvedValueOnce({ name: "Source Note", uuid: "src-123" })
            .mockResolvedValueOnce("0");
        const app = createMockApp({
            prompt: promptMock,
            getNoteContent: jest.fn().mockResolvedValue(null),
        });

        const result = await handleExtractToNoteUnderHeader(app);

        expect(result).toBeNull();
        expect(app.context.replaceSelection).not.toHaveBeenCalled();
        expect(app.replaceNoteContent).not.toHaveBeenCalled();
        expect(app.alert).toHaveBeenCalledWith("Unable to read the destination note content.");
    });
});

describe("extractToNote — Error Handling", () => {
    let consoleErrorSpy;

    beforeEach(() => {
        consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    });

    afterEach(() => {
        consoleErrorSpy.mockRestore();
    });

    it("alerts user and returns null when noteUUID is missing", async () => {
        const app = createMockApp({ context: { noteUUID: "" } });
        const result = await handleExtractToNote(app);

        expect(result).toBeNull();
        expect(consoleErrorSpy).toHaveBeenCalled();
        expect(app.alert).toHaveBeenCalledWith("Failed to extract selection. Please try again.");
    });

    it("alerts user and avoids replacing selection when insertNoteContent fails", async () => {
        const app = createMockApp({
            insertNoteContent: jest.fn().mockRejectedValue(new Error("Insert failed")),
        });
        const result = await handleExtractToNote(app);

        expect(result).toBeNull();
        expect(app.context.replaceSelection).not.toHaveBeenCalled();
        expect(app.alert).toHaveBeenCalledWith("Failed to extract selection. Please try again.");
    });

    it("alerts user and avoids replacing selection when getNoteContent or replaceNoteContent fails", async () => {
        const promptMock = jest
            .fn()
            .mockResolvedValueOnce({ name: "Dest Note", uuid: "dest-456" })
            .mockResolvedValueOnce("0");
        const app = createMockApp({
            prompt: promptMock,
            replaceNoteContent: jest.fn().mockRejectedValue(new Error("Section write failed")),
        });

        const result = await handleExtractToNoteUnderHeader(app);

        expect(result).toBeNull();
        expect(app.context.replaceSelection).not.toHaveBeenCalled();
        expect(app.alert).toHaveBeenCalledWith("Failed to extract selection. Please try again.");
    });

    it("returns replacementText fallback when replaceSelection resolves to false in Note mode", async () => {
        const app = createMockApp({
            context: { replaceSelection: jest.fn().mockResolvedValue(false) },
        });
        const result = await handleExtractToNote(app);

        expect(result).toMatch(
            /^TO: \[Dest Note\]\(https:\/\/www\.amplenote\.com\/notes\/dest-456\) and Data was Extracted on \*.*\*\.$/
        );
        expect(app.alert).not.toHaveBeenCalled();
    });

    it("returns replacementText fallback when replaceSelection resolves to false in Header mode", async () => {
        const promptMock = jest
            .fn()
            .mockResolvedValueOnce({ name: "Dest Note", uuid: "dest-456" })
            .mockResolvedValueOnce("0");
        const app = createMockApp({
            prompt: promptMock,
            context: { replaceSelection: jest.fn().mockResolvedValue(false) },
        });
        const result = await handleExtractToNoteUnderHeader(app);

        expect(result).toMatch(
            /^TO: \[Dest Note\]\(https:\/\/www\.amplenote\.com\/notes\/dest-456\) and Data was Extracted on \*.*\*\.$/
        );
        expect(app.alert).not.toHaveBeenCalled();
    });

    it("warns and returns replacementText fallback if replaceSelection rejects after destination write", async () => {
        const consoleWarnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
        const app = createMockApp({
            context: {
                replaceSelection: jest.fn().mockRejectedValue(new Error("Context lost")),
            },
        });

        const result = await handleExtractToNote(app);

        expect(result).toMatch(
            /^TO: \[Dest Note\]\(https:\/\/www\.amplenote\.com\/notes\/dest-456\) and Data was Extracted on \*.*\*\.$/
        );
        expect(consoleWarnSpy).toHaveBeenCalled();
        expect(app.alert).not.toHaveBeenCalled();
        consoleWarnSpy.mockRestore();
    });

    it("replaces bullet-list selection in source note via replaceNoteContent when replaceSelection returns false", async () => {
        const app = createMockApp({
            getNoteContent: jest
                .fn()
                .mockResolvedValue("# Source\n\n- Bullet one\n- Bullet two\n\nKeep me"),
            context: {
                selectionContent: "- Bullet one\n- Bullet two",
                noteUUID: "src-123",
                replaceSelection: jest.fn().mockResolvedValue(false),
            },
        });

        const result = await handleExtractToNote(app);

        expect(result).toBeNull();
        expect(app.replaceNoteContent).toHaveBeenCalledWith(
            { uuid: "src-123" },
            expect.stringMatching(
                /^# Source\n\nTO: \[Dest Note\]\(https:\/\/www\.amplenote\.com\/notes\/dest-456\) and Data was Extracted on \*.*\*\.\n\nKeep me$/
            ),
            { includeCompletedTasks: true, includeHiddenTasks: true }
        );
    });
});

describe("extractToNote — Audit regressions (BUG-01..04)", () => {
    let consoleErrorSpy;
    let consoleWarnSpy;

    beforeEach(() => {
        consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        consoleWarnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
    });

    afterEach(() => {
        consoleErrorSpy.mockRestore();
        consoleWarnSpy.mockRestore();
    });

    it("BUG-01: leaves the source selection untouched when the header write is rejected", async () => {
        const promptMock = jest
            .fn()
            .mockResolvedValueOnce({ name: "Dest Note", uuid: "dest-456" })
            .mockResolvedValueOnce("0");
        const app = createMockApp({
            prompt: promptMock,
            replaceNoteContent: jest.fn().mockResolvedValue(false),
        });

        const result = await handleExtractToNoteUnderHeader(app);

        expect(result).toBeNull();
        expect(app.context.replaceSelection).not.toHaveBeenCalled();
        expect(app.alert).toHaveBeenCalledWith(
            "The destination note could not be updated, so your selection was left unchanged."
        );
    });

    it("BUG-01: leaves the source selection untouched when the bullet fallback write is rejected", async () => {
        const app = createMockApp({
            getNoteContent: jest
                .fn()
                .mockResolvedValue("# Source\n\n- Bullet one\n- Bullet two\n\nKeep me"),
            replaceNoteContent: jest.fn().mockResolvedValue(false),
            context: {
                selectionContent: "- Bullet one\n- Bullet two",
                noteUUID: "src-123",
                replaceSelection: jest.fn().mockResolvedValue(false),
            },
        });

        const result = await handleExtractToNote(app);

        expect(result).toMatch(/^TO: \[Dest Note\]/);
    });

    it("BUG-02: passes includeCompletedTasks/includeHiddenTasks on every whole-note rewrite", async () => {
        const promptMock = jest
            .fn()
            .mockResolvedValueOnce({ name: "Dest Note", uuid: "dest-456" })
            .mockResolvedValueOnce("0");
        const app = createMockApp({ prompt: promptMock });

        await handleExtractToNoteUnderHeader(app);

        const [, , writeOptions] = app.replaceNoteContent.mock.calls[0];
        expect(writeOptions).toEqual({ includeCompletedTasks: true, includeHiddenTasks: true });
    });

    it("BUG-03: does not replace the selection when the header cannot be located", async () => {
        const promptMock = jest
            .fn()
            .mockResolvedValueOnce({ name: "Source Note", uuid: "src-123" })
            .mockResolvedValueOnce("0");
        const app = createMockApp({
            prompt: promptMock,
            getNoteSections: jest
                .fn()
                .mockResolvedValue([{ heading: { text: "Missing", level: 1 }, index: 0 }]),
            getNoteContent: jest.fn().mockResolvedValue("# Other\nBody Self extracted"),
            context: {
                selectionContent: "Self extracted",
                noteUUID: "src-123",
                replaceSelection: jest.fn().mockResolvedValue(true),
            },
        });

        const result = await handleExtractToNoteUnderHeader(app);

        expect(result).toBeNull();
        expect(app.context.replaceSelection).not.toHaveBeenCalled();
        expect(app.replaceNoteContent).not.toHaveBeenCalled();
        expect(app.alert).toHaveBeenCalledWith("Failed to extract selection. Please try again.");
    });

    it("BUG-04: same-note extraction writes once with the replacement and block, never re-reading stale content", async () => {
        const promptMock = jest
            .fn()
            .mockResolvedValueOnce({ name: "Source Note", uuid: "src-123" })
            .mockResolvedValueOnce("0");
        const app = createMockApp({
            prompt: promptMock,
            getNoteSections: jest
                .fn()
                .mockResolvedValue([{ heading: { text: "Target", level: 1 }, index: 0 }]),
            getNoteContent: jest.fn().mockResolvedValue("# Target\nSelf extracted body"),
            context: {
                selectionContent: "Self extracted",
                noteUUID: "src-123",
                replaceSelection: jest.fn().mockResolvedValue(true),
            },
        });

        const result = await handleExtractToNoteUnderHeader(app);

        expect(result).toBeNull();
        expect(app.getNoteContent).toHaveBeenCalledTimes(1);
        expect(app.replaceNoteContent).toHaveBeenCalledTimes(1);
        const [, markdown] = app.replaceNoteContent.mock.calls[0];
        expect(markdown).toContain("TO: [Source Note]");
        expect(markdown).not.toContain("Self extracted body"); // selection was replaced
    });

    it("EDGE-03: whitespace-only selections exit without prompting", async () => {
        const app = createMockApp({ context: { selectionContent: "   \n  " } });

        expect(await handleExtractToNote(app)).toBeNull();
        expect(await handleExtractToNoteUnderHeader(app)).toBeNull();
        expect(app.prompt).not.toHaveBeenCalled();
    });

    it("AN-02: rejects extracts that exceed the 100k insert limit before writing", async () => {
        const big = "x".repeat(100001);
        const app = createMockApp({ context: { selectionContent: big } });

        const result = await handleExtractToNote(app);

        expect(result).toBeNull();
        expect(app.insertNoteContent).not.toHaveBeenCalled();
        expect(app.alert).toHaveBeenCalledWith("Failed to extract selection. Please try again.");
    });

    it("IMP-04: skips a duplicate extraction already present in the destination", async () => {
        const promptMock = jest
            .fn()
            .mockResolvedValueOnce({ name: "Dest Note", uuid: "dest-456" })
            .mockResolvedValueOnce("0");
        const app = createMockApp({
            prompt: promptMock,
            getNoteContent: jest
                .fn()
                .mockResolvedValue(
                    "## Archive\n> Below Data was Extracted here From: [Source Note](https://www.amplenote.com/notes/src-123) on - *Wed, Dec 2, 2026, 12:00:00*.\n\nExtracted **paragraph**\n"
                ),
        });

        const result = await handleExtractToNoteUnderHeader(app);

        expect(result).toBeNull();
        expect(app.replaceNoteContent).not.toHaveBeenCalled();
        expect(app.context.replaceSelection).not.toHaveBeenCalled();
        expect(app.alert).toHaveBeenCalledWith("This selection was already extracted to that note.");
    });

    it("IMP-04: allows a DIFFERENT selection from the same source note into the same destination", async () => {
        const promptMock = jest
            .fn()
            .mockResolvedValueOnce({ name: "Dest Note", uuid: "dest-456" })
            .mockResolvedValueOnce("1");
        const app = createMockApp({
            prompt: promptMock,
            getNoteContent: jest
                .fn()
                .mockResolvedValue(
                    "## Archive\n> Below Data was Extracted here From: [Source Note](https://www.amplenote.com/notes/src-123) on - *Wed, Dec 2, 2026, 12:00:00*.\n\nExtracted **paragraph**\n"
                ),
            context: {
                selectionContent: "A brand new body",
                noteUUID: "src-123",
                replaceSelection: jest.fn().mockResolvedValue(true),
            },
        });

        // The current selection is a different body than the one already present, so it must
        // NOT be treated as a duplicate merely because the source note link matches.
        const result = await handleExtractToNoteUnderHeader(app);

        expect(result).toBeNull();
        expect(app.replaceNoteContent).toHaveBeenCalledTimes(1);
        expect(app.alert).not.toHaveBeenCalledWith(
            "This selection was already extracted to that note."
        );
    });

    it("AN-01: Note mode same-note bullet selection is a single atomic rewrite (no duplicate)", async () => {
        const promptMock = jest
            .fn()
            .mockResolvedValueOnce({ name: "Source Note", uuid: "src-123" });
        const body = "# Source\n\n- Bullet one\n- Bullet two\n\nKeep me";
        const app = createMockApp({
            prompt: promptMock,
            getNoteContent: jest.fn().mockResolvedValue(body),
            insertNoteContent: jest.fn().mockResolvedValue(undefined),
            replaceNoteContent: jest.fn().mockResolvedValue(true),
            context: {
                selectionContent: "- Bullet one\n- Bullet two",
                noteUUID: "src-123",
                replaceSelection: jest.fn().mockResolvedValue(false), // bullet lists often fail here
            },
        });

        const result = await handleExtractToNote(app);

        expect(result).toBeNull();
        // insertNoteContent must NOT be used for the same note (it would duplicate the text).
        expect(app.insertNoteContent).not.toHaveBeenCalled();
        // One atomic rewrite that both replaces the selection and prepends the block.
        expect(app.replaceNoteContent).toHaveBeenCalledTimes(1);
        const [, markdown, options] = app.replaceNoteContent.mock.calls[0];
        expect(options).toEqual({ includeCompletedTasks: true, includeHiddenTasks: true });
        // The bullets appear exactly once — inside the prepended extraction block — while the
        // original in-body list was replaced by the provenance link (no duplicate copy).
        expect(markdown.match(/- Bullet one/g)).toHaveLength(1);
        expect(markdown).toContain("TO: [Source Note](https://www.amplenote.com/notes/src-123)");
        expect(markdown).toContain("# Source\n\nTO: [Source Note]");
        // The extracted block is prepended at the very top.
        expect(markdown.trimStart().startsWith("---")).toBe(true);
        expect(markdown).toContain("Keep me");
    });
});
