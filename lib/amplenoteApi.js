import { DESTINATION_PROMPT_TITLE, DESTINATION_PROMPT_OPTIONS } from "./constants.js";

/**
 * Returns the formatted string representation of the current editor selection.
 *
 * @param {object} app - The Amplenote plugin app API object.
 * @returns {string} The selected text, or an empty string if unavailable.
 */
export function getSelectionText(app) {
    return app?.context?.selectionContent?.toLocaleString() ?? "";
}

/**
 * Fetches the note handle for the currently active note.
 *
 * @param {object} app - The Amplenote plugin app API object.
 * @returns {Promise<{ name: string, uuid: string } | null>} The active note handle, or null if not found.
 */
export async function findCurrentNote(app) {
    const noteUuid = app?.context?.noteUUID;
    if (!noteUuid || typeof noteUuid !== "string") {
        throw new Error("Cannot find current note: missing or invalid noteUUID.");
    }

    try {
        return await app.findNote({ uuid: noteUuid });
    } catch (error) {
        console.error("Failed to find current note:", error);
        throw error;
    }
}

/**
 * Prompts the user to select a destination note.
 *
 * @param {object} app - The Amplenote plugin app API object.
 * @returns {Promise<{ name: string, uuid: string } | null>} The selected note handle, or null if cancelled.
 */
export async function promptDestinationNote(app) {
    try {
        return await app.prompt(DESTINATION_PROMPT_TITLE, DESTINATION_PROMPT_OPTIONS);
    } catch (error) {
        console.error("Failed to prompt for destination note:", error);
        throw error;
    }
}

/**
 * Inserts content into the specified note.
 *
 * @param {object} app - The Amplenote plugin app API object.
 * @param {string} noteUuid - UUID of the destination note.
 * @param {string} content - Markdown content to insert.
 * @returns {Promise<void>}
 */
export async function insertNoteContent(app, noteUuid, content) {
    if (!noteUuid || typeof noteUuid !== "string") {
        throw new Error("Cannot insert note content: missing or invalid destination note UUID.");
    }
    if (typeof content !== "string") {
        throw new Error("Cannot insert note content: content must be a string.");
    }

    try {
        return await app.insertNoteContent({ uuid: noteUuid }, content);
    } catch (error) {
        console.error(`Failed to insert content into note ${noteUuid}:`, error);
        throw error;
    }
}

/**
 * Replaces the current editor selection with the provided text.
 *
 * @param {object} app - The Amplenote plugin app API object.
 * @param {string} content - Replacement text for the selection.
 * @returns {Promise<void>}
 */
export async function replaceSelection(app, content) {
    if (typeof content !== "string") {
        throw new Error("Cannot replace selection: content must be a string.");
    }

    try {
        return await app.context.replaceSelection(content);
    } catch (error) {
        console.error("Failed to replace selection:", error);
        throw error;
    }
}

/**
 * Displays an alert message to the user when supported by the Amplenote runtime.
 *
 * @param {object} app - The Amplenote plugin app API object.
 * @param {string} message - Message to display.
 * @returns {Promise<void>}
 */
export async function alertUser(app, message) {
    try {
        if (typeof app?.alert === "function") {
            await app.alert(message);
        }
    } catch (error) {
        console.error("Failed to display alert:", error);
    }
}
