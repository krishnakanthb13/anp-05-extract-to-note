import { jest } from "@jest/globals";
import {
    getSelectionText,
    findCurrentNote,
    promptDestinationNote,
    promptHeaderSelection,
    getNoteSections,
    getNoteContent,
    insertNoteContent,
    replaceNoteContent,
    replaceSelection,
    alertUser,
} from "../lib/amplenoteApi.js";
import {
    DESTINATION_PROMPT_TITLE,
    DESTINATION_PROMPT_OPTIONS,
    HEADER_SELECT_INPUT_LABEL,
} from "../lib/constants.js";

const createMockApp = (overrides = {}) => {
    const contextOverrides = overrides.context ?? {};
    return {
        findNote: jest.fn().mockResolvedValue({ name: "Source Note", uuid: "src-uuid" }),
        prompt: jest.fn().mockResolvedValue({ name: "Dest Note", uuid: "dest-uuid" }),
        getNoteSections: jest.fn().mockResolvedValue([{ heading: { text: "H1", level: 1 }, index: 0 }]),
        getNoteContent: jest.fn().mockResolvedValue("# H1\nBody"),
        insertNoteContent: jest.fn().mockResolvedValue(undefined),
        replaceNoteContent: jest.fn().mockResolvedValue(true),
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

    it("promptHeaderSelection invokes app.prompt with header select options", async () => {
        const app = createMockApp({ prompt: jest.fn().mockResolvedValue("1") });
        const options = [
            { label: "# First", value: "0" },
            { label: "## Second", value: "1" },
        ];
        const result = await promptHeaderSelection(app, "Dest Note", options);

        expect(app.prompt).toHaveBeenCalledWith('Select a header in "Dest Note"', {
            inputs: [
                {
                    label: HEADER_SELECT_INPUT_LABEL,
                    type: "select",
                    options,
                },
            ],
        });
        expect(result).toBe("1");
    });

    it("getNoteSections and getNoteContent delegate to app methods", async () => {
        const app = createMockApp();
        const sections = await getNoteSections(app, "dest-uuid");
        const content = await getNoteContent(app, "dest-uuid");

        expect(app.getNoteSections).toHaveBeenCalledWith({ uuid: "dest-uuid" });
        expect(sections).toEqual([{ heading: { text: "H1", level: 1 }, index: 0 }]);
        expect(app.getNoteContent).toHaveBeenCalledWith({ uuid: "dest-uuid" });
        expect(content).toBe("# H1\nBody");
    });

    it("insertNoteContent and replaceNoteContent delegate to app methods", async () => {
        const app = createMockApp();
        await insertNoteContent(app, "dest-uuid", "body");
        await replaceNoteContent(app, "dest-uuid", "updated");
        await replaceNoteContent(app, "dest-uuid", "section body", { section: { index: 0 } });

        expect(app.insertNoteContent).toHaveBeenCalledWith({ uuid: "dest-uuid" }, "body");
        expect(app.replaceNoteContent).toHaveBeenNthCalledWith(1, { uuid: "dest-uuid" }, "updated");
        expect(app.replaceNoteContent).toHaveBeenNthCalledWith(
            2,
            { uuid: "dest-uuid" },
            "section body",
            { section: { index: 0 } }
        );
    });

    it("replaceSelection and alertUser delegate to app methods", async () => {
        const app = createMockApp();
        await replaceSelection(app, "replacement");
        await alertUser(app, "Hello");

        expect(app.context.replaceSelection).toHaveBeenCalledWith("replacement");
        expect(app.alert).toHaveBeenCalledWith("Hello");
    });
});

describe("amplenoteApi — Edge Cases", () => {
    it("getSelectionText falls back to fallbackText or empty string when selectionContent is missing", () => {
        expect(getSelectionText(null)).toBe("");
        expect(getSelectionText({})).toBe("");
        expect(getSelectionText({ context: { selectionContent: null } })).toBe("");
        expect(getSelectionText({ context: { selectionContent: "" } }, "fallback")).toBe("fallback");
    });

    it("promptDestinationNote and promptHeaderSelection normalize array and null responses", async () => {
        const arrayApp = createMockApp({
            prompt: jest.fn().mockResolvedValue([{ name: "Dest", uuid: "d1" }, "next"]),
        });
        expect(await promptDestinationNote(arrayApp)).toEqual({ name: "Dest", uuid: "d1" });

        const cancelApp = createMockApp({ prompt: jest.fn().mockResolvedValue(null) });
        expect(await promptDestinationNote(cancelApp)).toBeNull();
        expect(
            await promptHeaderSelection(cancelApp, null, [{ label: "# H", value: "0" }])
        ).toBeNull();
        expect(cancelApp.prompt).toHaveBeenLastCalledWith(
            'Select a header in "Untitled Note"',
            expect.any(Object)
        );
    });

    it("getNoteSections returns [] when app.getNoteSections returns non-array", async () => {
        const app = createMockApp({ getNoteSections: jest.fn().mockResolvedValue(null) });
        expect(await getNoteSections(app, "dest-uuid")).toEqual([]);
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

    it("findCurrentNote validates noteUUID and logs API errors", async () => {
        const badApp = createMockApp({ context: { noteUUID: "" } });
        await expect(findCurrentNote(badApp)).rejects.toThrow("missing or invalid noteUUID");

        const failingApp = createMockApp({
            findNote: jest.fn().mockRejectedValue(new Error("DB error")),
        });
        await expect(findCurrentNote(failingApp)).rejects.toThrow("DB error");
        expect(consoleErrorSpy).toHaveBeenCalled();
    });

    it("promptDestinationNote and promptHeaderSelection validate and log API errors", async () => {
        const failingApp = createMockApp({
            prompt: jest.fn().mockRejectedValue(new Error("Prompt error")),
        });
        await expect(promptDestinationNote(failingApp)).rejects.toThrow("Prompt error");
        await expect(promptHeaderSelection(failingApp, "Note", [])).rejects.toThrow(
            "no header options provided"
        );
        await expect(
            promptHeaderSelection(failingApp, "Note", [{ label: "# H", value: "0" }])
        ).rejects.toThrow("Prompt error");
        expect(consoleErrorSpy).toHaveBeenCalled();
    });

    it("getNoteSections and getNoteContent validate UUID and log API errors", async () => {
        const failingApp = createMockApp({
            getNoteSections: jest.fn().mockRejectedValue(new Error("Sections error")),
            getNoteContent: jest.fn().mockRejectedValue(new Error("Content error")),
        });
        await expect(getNoteSections(failingApp, "")).rejects.toThrow("missing or invalid note UUID");
        await expect(getNoteContent(failingApp, null)).rejects.toThrow("missing or invalid note UUID");
        await expect(getNoteSections(failingApp, "u1")).rejects.toThrow("Sections error");
        await expect(getNoteContent(failingApp, "u1")).rejects.toThrow("Content error");
        expect(consoleErrorSpy).toHaveBeenCalled();
    });

    it("insertNoteContent and replaceNoteContent validate arguments and log API errors", async () => {
        const failingApp = createMockApp({
            insertNoteContent: jest.fn().mockRejectedValue(new Error("Insert failed")),
            replaceNoteContent: jest.fn().mockRejectedValue(new Error("Replace note failed")),
        });
        await expect(insertNoteContent(failingApp, "", "x")).rejects.toThrow(
            "missing or invalid destination note UUID"
        );
        await expect(insertNoteContent(failingApp, "d1", null)).rejects.toThrow(
            "content must be a string"
        );
        await expect(replaceNoteContent(failingApp, "", "x")).rejects.toThrow(
            "missing or invalid note UUID"
        );
        await expect(replaceNoteContent(failingApp, "d1", 123)).rejects.toThrow(
            "content must be a string"
        );

        await expect(insertNoteContent(failingApp, "d1", "x")).rejects.toThrow("Insert failed");
        await expect(replaceNoteContent(failingApp, "d1", "x")).rejects.toThrow(
            "Replace note failed"
        );
        expect(consoleErrorSpy).toHaveBeenCalled();
    });

    it("replaceSelection validates content, runtime availability, and logs API errors", async () => {
        const app = createMockApp();
        await expect(replaceSelection(app, 123)).rejects.toThrow("content must be a string");
        await expect(replaceSelection({ context: {} }, "new text")).rejects.toThrow(
            "replaceSelection is unavailable"
        );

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
