import { jest } from "@jest/globals";
import plugin from "../extract-to-note.js";

const createMockApp = (overrides = {}) => {
    const contextOverrides = overrides.context ?? {};
    return {
        findNote: jest.fn().mockResolvedValue({ name: "Daily Note", uuid: "daily-1" }),
        prompt: jest.fn().mockResolvedValue({ name: "Archive Note", uuid: "archive-2" }),
        getNoteSections: jest
            .fn()
            .mockResolvedValue([{ heading: { text: "Highlights", level: 2 }, index: 0 }]),
        getNoteContent: jest.fn().mockResolvedValue("## Highlights\nExisting highlight"),
        insertNoteContent: jest.fn().mockResolvedValue(undefined),
        replaceNoteContent: jest.fn().mockResolvedValue(true),
        alert: jest.fn().mockResolvedValue(undefined),
        ...overrides,
        context: {
            selectionContent: "Sample selection",
            noteUUID: "daily-1",
            replaceSelection: jest.fn().mockResolvedValue(undefined),
            ...contextOverrides,
        },
    };
};

describe("extract-to-note Entry — Happy Path", () => {
    it("exports replaceText with Note and Header options", () => {
        expect(plugin).toBeDefined();
        expect(typeof plugin.replaceText?.Note).toBe("function");
        expect(typeof plugin.replaceText?.Header).toBe("function");
    });

    it("executes Note workflow and returns null", async () => {
        const app = createMockApp();
        const result = await plugin.replaceText.Note(app, "Sample selection");

        expect(result).toBeNull();
        expect(app.insertNoteContent).toHaveBeenCalledWith(
            { uuid: "archive-2" },
            expect.stringContaining("Sample selection")
        );
        expect(app.context.replaceSelection).toHaveBeenCalledWith(
            expect.stringContaining(
                "TO: [Archive Note](https://www.amplenote.com/notes/archive-2)"
            )
        );
    });

    it("executes Header workflow and preserves existing header content", async () => {
        const promptMock = jest
            .fn()
            .mockResolvedValueOnce({ name: "Archive Note", uuid: "archive-2" })
            .mockResolvedValueOnce("0");
        const app = createMockApp({ prompt: promptMock });

        const result = await plugin.replaceText.Header(app, "Sample selection");

        expect(result).toBeNull();
        expect(app.replaceNoteContent).toHaveBeenCalledWith(
            { uuid: "archive-2" },
            expect.stringMatching(/## Highlights[\s\S]*Sample selection[\s\S]*Existing highlight/),
            { includeCompletedTasks: true, includeHiddenTasks: true }
        );
        expect(app.context.replaceSelection).toHaveBeenCalledWith(
            expect.stringContaining(
                "TO: [Archive Note](https://www.amplenote.com/notes/archive-2)"
            )
        );
    });
});

describe("extract-to-note Entry — Edge Cases", () => {
    it("returns null without side effects when prompt is cancelled", async () => {
        const app = createMockApp({ prompt: jest.fn().mockResolvedValue(null) });
        const result = await plugin.replaceText.Note(app, "Sample selection");

        expect(result).toBeNull();
        expect(app.insertNoteContent).not.toHaveBeenCalled();
        expect(app.context.replaceSelection).not.toHaveBeenCalled();
    });
});

describe("extract-to-note Entry — Error Handling", () => {
    it("catches runtime errors, alerts the user, and returns null", async () => {
        const consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        const app = createMockApp({
            insertNoteContent: jest.fn().mockRejectedValue(new Error("Network timeout")),
        });

        const result = await plugin.replaceText.Note(app, "Sample selection");

        expect(result).toBeNull();
        expect(app.alert).toHaveBeenCalledWith("Failed to extract selection. Please try again.");
        consoleErrorSpy.mockRestore();
    });
});
