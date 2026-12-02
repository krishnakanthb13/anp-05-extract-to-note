import {
    getSelectionText,
    findCurrentNote,
    promptDestinationNote,
    insertNoteContent,
    replaceSelection,
    alertUser,
} from "./amplenoteApi.js";
import {
    buildNoteLink,
    formatExtractionDate,
    buildExtractedContent,
    buildReplacementText,
} from "./formatting.js";

/**
 * Handles the replaceText action to extract the selected content into another note
 * and replace the selection with a dated link to the destination note.
 *
 * @param {object} app - The Amplenote plugin app API object.
 * @returns {Promise<null>} Always resolves to null after completion or cancellation.
 */
export async function handleExtractToNote(app) {
    try {
        const selectedText = getSelectionText(app);
        if (!selectedText) {
            return null;
        }

        const sourceNote = await findCurrentNote(app);
        if (!sourceNote) {
            console.error("Extract to Note: could not locate the current note.");
            await alertUser(app, "Unable to locate the current source note.");
            return null;
        }

        const destinationNote = await promptDestinationNote(app);
        if (!destinationNote) {
            return null;
        }

        const extractedAt = new Date();
        const sourceNoteLink = buildNoteLink(sourceNote);
        const extractedContent = buildExtractedContent(sourceNoteLink, selectedText, extractedAt);

        const formattedDate = formatExtractionDate(extractedAt);
        const destinationNoteLink = buildNoteLink(destinationNote);
        const replacementText = buildReplacementText(destinationNoteLink, formattedDate);

        await insertNoteContent(app, destinationNote.uuid, extractedContent);
        await replaceSelection(app, replacementText);
    } catch (error) {
        console.error("Extract to Note failed:", error);
        await alertUser(app, `Failed to extract selection: ${error.message}`);
    }

    return null;
}
