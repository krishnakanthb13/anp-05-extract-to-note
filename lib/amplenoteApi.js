import {
    DESTINATION_PROMPT_TITLE,
    DESTINATION_PROMPT_OPTIONS,
    HEADER_SELECT_INPUT_LABEL,
} from "./constants.js";
import { getNoteDisplayName } from "./formatting.js";

/**
 * Normalizes an `app.prompt` response to its primary value or `null` when cancelled.
 *
 * @param {unknown} result - Raw value returned by `app.prompt`.
 * @returns {unknown} Normalized first input value or `null`.
 */
function normalizePromptValue(result) {
    if (result === null || result === undefined) {
        return null;
    }
    return Array.isArray(result) ? (result[0] ?? null) : result;
}

/**
 * Validates that a note UUID is a non-empty string before calling an `app.*` API.
 *
 * @param {unknown} noteUuid - Candidate note UUID.
 * @param {string} actionName - Human-readable operation name for error context.
 * @returns {void}
 */
function validateNoteUuid(noteUuid, actionName) {
    if (!noteUuid || typeof noteUuid !== "string") {
        throw new Error(`Cannot ${actionName}: missing or invalid note UUID.`);
    }
}

/**
 * Returns the formatted string representation of the current editor selection,
 * falling back to the plain text argument when selectionContent is unavailable.
 *
 * @param {object} app - The Amplenote plugin app API object.
 * @param {string} [fallbackText=""] - Plain text fallback passed to replaceText.
 * @returns {string} The selected text, or an empty string if unavailable.
 */
export function getSelectionText(app, fallbackText = "") {
    const selectionContent = app?.context?.selectionContent;
    if (selectionContent !== null && selectionContent !== undefined) {
        const formatted = String(selectionContent);
        if (formatted) {
            return formatted;
        }
    }
    return typeof fallbackText === "string" ? fallbackText : "";
}

/**
 * Fetches the note handle for the currently active note.
 *
 * @param {object} app - The Amplenote plugin app API object.
 * @returns {Promise<{ name: string | null, uuid: string } | null>} The active note handle, or null if not found.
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
 * @param {string} [title=DESTINATION_PROMPT_TITLE] - Prompt dialog title.
 * @param {object} [options=DESTINATION_PROMPT_OPTIONS] - Prompt configuration options.
 * @returns {Promise<{ name: string | null, uuid: string } | null>} The selected note handle, or null if cancelled.
 */
export async function promptDestinationNote(
    app,
    title = DESTINATION_PROMPT_TITLE,
    options = DESTINATION_PROMPT_OPTIONS
) {
    try {
        const result = await app.prompt(title, options);
        return normalizePromptValue(result);
    } catch (error) {
        console.error("Failed to prompt for destination note:", error);
        throw error;
    }
}

/**
 * Prompts the user to pick a header from the selected destination note.
 *
 * @param {object} app - The Amplenote plugin app API object.
 * @param {string | null} noteName - Display name of the selected destination note.
 * @param {Array<{ label: string, value: string }>} headerOptions - Select dropdown options for headers.
 * @returns {Promise<string | null>} Selected header option value, or null if cancelled.
 */
export async function promptHeaderSelection(app, noteName, headerOptions) {
    if (!Array.isArray(headerOptions) || headerOptions.length === 0) {
        throw new Error("Cannot prompt for header selection: no header options provided.");
    }

    const displayName = getNoteDisplayName(noteName);

    try {
        const result = await app.prompt(`Select a header in "${displayName}"`, {
            inputs: [
                {
                    label: HEADER_SELECT_INPUT_LABEL,
                    type: "select",
                    options: headerOptions,
                },
            ],
        });
        return normalizePromptValue(result);
    } catch (error) {
        console.error("Failed to prompt for destination header:", error);
        throw error;
    }
}

/**
 * Fetches the heading/horizontal-rule sections of a note.
 *
 * @param {object} app - The Amplenote plugin app API object.
 * @param {string} noteUuid - UUID of the target note.
 * @returns {Promise<Array<object>>} Array of section descriptors.
 */
export async function getNoteSections(app, noteUuid) {
    validateNoteUuid(noteUuid, "get note sections");

    try {
        const sections = await app.getNoteSections({ uuid: noteUuid });
        return Array.isArray(sections) ? sections : [];
    } catch (error) {
        console.error(`Failed to get sections for note ${noteUuid}:`, error);
        throw error;
    }
}

/**
 * Fetches the full Markdown content of a note.
 *
 * @param {object} app - The Amplenote plugin app API object.
 * @param {string} noteUuid - UUID of the target note.
 * @returns {Promise<string | null>} Markdown content of the note, or null if unavailable.
 */
export async function getNoteContent(app, noteUuid) {
    validateNoteUuid(noteUuid, "get note content");

    try {
        return await app.getNoteContent({ uuid: noteUuid });
    } catch (error) {
        console.error(`Failed to get content for note ${noteUuid}:`, error);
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
 * Replaces the content of a note (or a specific section when options.section is passed).
 *
 * @param {object} app - The Amplenote plugin app API object.
 * @param {string} noteUuid - UUID of the target note.
 * @param {string} content - Replacement Markdown content.
 * @param {object} [options] - Optional replacement options (e.g., section).
 * @returns {Promise<boolean>} Whether the replacement succeeded.
 */
export async function replaceNoteContent(app, noteUuid, content, options) {
    validateNoteUuid(noteUuid, "replace note content");
    if (typeof content !== "string") {
        throw new Error("Cannot replace note content: content must be a string.");
    }

    try {
        return options
            ? await app.replaceNoteContent({ uuid: noteUuid }, content, options)
            : await app.replaceNoteContent({ uuid: noteUuid }, content);
    } catch (error) {
        console.error(`Failed to replace content for note ${noteUuid}:`, error);
        throw error;
    }
}

/**
 * Replaces the current editor selection with the provided text.
 *
 * @param {object} app - The Amplenote plugin app API object.
 * @param {string} content - Replacement text for the selection.
 * @returns {Promise<boolean | undefined>} Boolean indicating whether the selection was replaced.
 */
export async function replaceSelection(app, content) {
    if (typeof content !== "string") {
        throw new Error("Cannot replace selection: content must be a string.");
    }
    if (typeof app?.context?.replaceSelection !== "function") {
        throw new Error("Cannot replace selection: app.context.replaceSelection is unavailable.");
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
