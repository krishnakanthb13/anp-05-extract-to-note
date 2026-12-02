import { jest } from "@jest/globals";
import {
    getSelectionText,
    findCurrentNote,
    promptDestinationNote,
    insertNoteContent,
    replaceSelection,
    alertUser,
} from "../lib/amplenoteApi.js";
import { DESTINATION_PROMPT_TITLE, DESTINATION_PROMPT_OPTIONS } from "../lib/constants.js";

const createMockApp = (overrides = {}) => {
    const contextOverrides = overrides.context ?? {};
    return {
        findNote: jest.fn().mockResolvedValue({ name: "Source Note", uuid: "src-uuid" }),
        prompt: jest.fn().mockResolvedValue({ name: "Dest Note", uuid: "dest-uuid" }),
        insertNoteContent: jest.fn().mockResolvedValue(undefined),
        alert: jest.fn().mockResolvedValue(undefined),
        ...overrides,
        context: {
            selectionContent: "Selected **text**",
            noteUUID: "src-uuid",
            replaceSelection: jest.fn().mockResolvedValue(undefined),
            ...contextOverrides,
        },
    };
};

describe("amplenoteApi — Happy Path", () => {
    it("getSelectionText returns stringified app.context.selectionContent", () => {
        const app = createMockApp();
        expect(getSelectionText(app)).toBe("Selected **text**");
    });

    it("findCurrentNote queries app.findNote with app.context.noteUUID", async () => {
        const app = createMockApp();
        const note = await findCurrentNote(app);

        expect(app.findNote).toHaveBeenCalledWith({ uuid: "src-uuid" });
        expect(note).toEqual({ name: "Source Note", uuid: "src-uuid" });
    });

    it("promptDestinationNote invokes app.prompt with destination note options", async () => {
        const app = createMockApp();
        const result = await promptDestinationNote(app);

        expect(app.prompt).toHaveBeenCalledWith(
            DESTINATION_PROMPT_TITLE,
            DESTINATION_PROMPT_OPTIONS
        );
        expect(result).toEqual({ name: "Dest Note", uuid: "dest-uuid" });
    });

    it("insertNoteContent delegates to app.insertNoteContent", async () => {
        const app = createMockApp();
        await insertNoteContent(app, "dest-uuid", "body");

        expect(app.insertNoteContent).toHaveBeenCalledWith({ uuid: "dest-uuid" }, "body");
    });

    it("replaceSelection delegates to app.context.replaceSelection", async () => {
        const app = createMockApp();
        await replaceSelection(app, "replacement");

        expect(app.context.replaceSelection).toHaveBeenCalledWith("replacement");
    });

    it("alertUser calls app.alert when defined", async () => {
        const app = createMockApp();
        await alertUser(app, "Hello");

        expect(app.alert).toHaveBeenCalledWith("Hello");
    });
});

describe("amplenoteApi — Edge Cases", () => {
    it("getSelectionText returns empty string when app, context, or selectionContent is missing", () => {
        expect(getSelectionText(null)).toBe("");
        expect(getSelectionText({})).toBe("");
        expect(getSelectionText({ context: { selectionContent: null } })).toBe("");
        expect(getSelectionText({ context: { selectionContent: "" } })).toBe("");
    });

    it("promptDestinationNote returns null when user cancels prompt", async () => {
        const app = createMockApp({ prompt: jest.fn().mockResolvedValue(null) });
        expect(await promptDestinationNote(app)).toBeNull();
    });

    it("alertUser exits safely when app.alert is unavailable", async () => {
        await expect(alertUser({}, "No alert")).resolves.toBeUndefined();
        await expect(alertUser(null, "No app")).resolves.toBeUndefined();
    });
});

describe("amplenoteApi — Error Handling", () => {
    let consoleErrorSpy;

    beforeEach(() => {
        consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    });

    afterEach(() => {
        consoleErrorSpy.mockRestore();
    });

    it("findCurrentNote throws when noteUUID is missing or invalid", async () => {
        const app = createMockApp({ context: { noteUUID: "" } });
        await expect(findCurrentNote(app)).rejects.toThrow("missing or invalid noteUUID");
        expect(app.findNote).not.toHaveBeenCalled();
    });

    it("findCurrentNote logs and rethrows API errors", async () => {
        const app = createMockApp({
            findNote: jest.fn().mockRejectedValue(new Error("DB error")),
        });
        await expect(findCurrentNote(app)).rejects.toThrow("DB error");
        expect(consoleErrorSpy).toHaveBeenCalled();
    });

    it("promptDestinationNote logs and rethrows API errors", async () => {
        const app = createMockApp({
            prompt: jest.fn().mockRejectedValue(new Error("Prompt error")),
        });
        await expect(promptDestinationNote(app)).rejects.toThrow("Prompt error");
        expect(consoleErrorSpy).toHaveBeenCalled();
    });

    it("insertNoteContent validates arguments and logs API errors", async () => {
        const app = createMockApp();
        await expect(insertNoteContent(app, "", "content")).rejects.toThrow(
            "missing or invalid destination note UUID"
        );
        await expect(insertNoteContent(app, "dest-uuid", null)).rejects.toThrow(
            "content must be a string"
        );

        const failingApp = createMockApp({
            insertNoteContent: jest.fn().mockRejectedValue(new Error("Write failed")),
        });
        await expect(insertNoteContent(failingApp, "dest-uuid", "content")).rejects.toThrow(
            "Write failed"
        );
        expect(consoleErrorSpy).toHaveBeenCalled();
    });

    it("replaceSelection validates content and logs API errors", async () => {
        const app = createMockApp();
        await expect(replaceSelection(app, 123)).rejects.toThrow("content must be a string");

        const failingApp = createMockApp({
            context: { replaceSelection: jest.fn().mockRejectedValue(new Error("Replace failed")) },
        });
        await expect(replaceSelection(failingApp, "new text")).rejects.toThrow("Replace failed");
        expect(consoleErrorSpy).toHaveBeenCalled();
    });

    it("alertUser logs and swallows errors from app.alert", async () => {
        const app = createMockApp({
            alert: jest.fn().mockRejectedValue(new Error("Alert unavailable")),
        });
        await expect(alertUser(app, "Notice")).resolves.toBeUndefined();
        expect(consoleErrorSpy).toHaveBeenCalled();
    });
});
