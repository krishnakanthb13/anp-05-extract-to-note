import { jest } from "@jest/globals";
import { handleExtractToNote } from "../lib/extractToNote.js";

const createMockApp = (overrides = {}) => {
    const contextOverrides = overrides.context ?? {};
    return {
        findNote: jest.fn().mockResolvedValue({ name: "Source Note", uuid: "src-123" }),
        prompt: jest.fn().mockResolvedValue({ name: "Dest Note", uuid: "dest-456" }),
        insertNoteContent: jest.fn().mockResolvedValue(undefined),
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
    it("extracts selection to destination note and replaces selection with dated link", async () => {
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
        expect(insertedContent).toContain("Extracted **paragraph**");

        expect(app.context.replaceSelection).toHaveBeenCalledTimes(1);
        const [replacement] = app.context.replaceSelection.mock.calls[0];
        expect(replacement).toMatch(
            /^TO: \[Dest Note\]\(https:\/\/www\.amplenote\.com\/notes\/dest-456\) and Data was Extracted on \*.*\*\.$/
        );
    });
});

describe("handleExtractToNote — Edge Cases & Regression", () => {
    let consoleErrorSpy;

    beforeEach(() => {
        consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    });

    afterEach(() => {
        consoleErrorSpy.mockRestore();
    });

    it("returns null early when selection is empty without querying notes or prompting", async () => {
        const app = createMockApp({ context: { selectionContent: "" } });
        const result = await handleExtractToNote(app);

        expect(result).toBeNull();
        expect(app.findNote).not.toHaveBeenCalled();
        expect(app.prompt).not.toHaveBeenCalled();
        expect(app.insertNoteContent).not.toHaveBeenCalled();
        expect(app.context.replaceSelection).not.toHaveBeenCalled();
    });

    it("returns null and alerts user when current source note cannot be found", async () => {
        const app = createMockApp({ findNote: jest.fn().mockResolvedValue(null) });
        const result = await handleExtractToNote(app);

        expect(result).toBeNull();
        expect(app.alert).toHaveBeenCalledWith("Unable to locate the current source note.");
        expect(app.prompt).not.toHaveBeenCalled();
        expect(app.insertNoteContent).not.toHaveBeenCalled();
    });

    it("returns null gracefully when user cancels destination prompt (regression)", async () => {
        const app = createMockApp({ prompt: jest.fn().mockResolvedValue(null) });
        const result = await handleExtractToNote(app);

        expect(result).toBeNull();
        expect(app.insertNoteContent).not.toHaveBeenCalled();
        expect(app.context.replaceSelection).not.toHaveBeenCalled();
        expect(app.alert).not.toHaveBeenCalled();
    });
});

describe("handleExtractToNote — Error Handling", () => {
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
        expect(consoleErrorSpy).toHaveBeenCalled();
        expect(app.alert).toHaveBeenCalledWith("Failed to extract selection: Insert failed");
    });

    it("alerts user and returns null when replaceSelection fails", async () => {
        const app = createMockApp({
            context: {
                replaceSelection: jest.fn().mockRejectedValue(new Error("Replace failed")),
            },
        });
        const result = await handleExtractToNote(app);

        expect(result).toBeNull();
        expect(consoleErrorSpy).toHaveBeenCalled();
        expect(app.alert).toHaveBeenCalledWith("Failed to extract selection: Replace failed");
    });
});
