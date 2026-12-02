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
        const [destHandle, updatedMarkdown] = app.replaceNoteContent.mock.calls[0];
        expect(destHandle).toEqual({ uuid: "dest-456" });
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
                return "# Target\nExisting body";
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
        expect(callOrder).toEqual([
            "getNoteContent",
            "replaceSelection",
            "getNoteContent",
            "replaceNoteContent",
        ]);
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
        expect(app.alert).toHaveBeenCalledWith(
            expect.stringContaining("Failed to extract selection:")
        );
    });

    it("alerts user and avoids replacing selection when insertNoteContent fails", async () => {
        const app = createMockApp({
            insertNoteContent: jest.fn().mockRejectedValue(new Error("Insert failed")),
        });
        const result = await handleExtractToNote(app);

        expect(result).toBeNull();
        expect(app.context.replaceSelection).not.toHaveBeenCalled();
        expect(app.alert).toHaveBeenCalledWith("Failed to extract selection: Insert failed");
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
        expect(app.alert).toHaveBeenCalledWith(
            "Failed to extract selection: Section write failed"
        );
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
            )
        );
    });
});
