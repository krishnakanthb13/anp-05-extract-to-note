import { jest } from "@jest/globals";
import plugin from "../extract-to-note.js";

const createMockApp = (overrides = {}) => {
    const contextOverrides = overrides.context ?? {};
    return {
        findNote: jest.fn().mockResolvedValue({ name: "Daily Note", uuid: "daily-1" }),
        prompt: jest.fn().mockResolvedValue({ name: "Archive Note", uuid: "archive-2" }),
        insertNoteContent: jest.fn().mockResolvedValue(undefined),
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
    it("exports plugin object with replaceText handler", () => {
        expect(plugin).toBeDefined();
        expect(typeof plugin.replaceText).toBe("function");
    });

    it("executes full replaceText extraction workflow and returns null", async () => {
        const app = createMockApp();
        const result = await plugin.replaceText(app, "Sample selection");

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
});

describe("extract-to-note Entry — Edge Cases", () => {
    it("returns null without side effects when prompt is cancelled", async () => {
        const app = createMockApp({ prompt: jest.fn().mockResolvedValue(null) });
        const result = await plugin.replaceText(app, "Sample selection");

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

        const result = await plugin.replaceText(app, "Sample selection");

        expect(result).toBeNull();
        expect(app.alert).toHaveBeenCalledWith("Failed to extract selection: Network timeout");
        consoleErrorSpy.mockRestore();
    });
});
