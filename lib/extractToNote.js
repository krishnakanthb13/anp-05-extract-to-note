import {
    HEADER_DESTINATION_PROMPT_TITLE,
    HEADER_DESTINATION_PROMPT_OPTIONS,
    UNTITLED_NOTE_NAME,
} from "./constants.js";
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
} from "./amplenoteApi.js";
import {
    buildNoteLink,
    formatExtractionDate,
    buildExtractedContent,
    buildReplacementText,
    extractHeadingSections,
    buildHeaderSelectOptions,
    insertContentUnderHeader,
} from "./formatting.js";

async function prepareExtractionContext(app, fallbackText) {
    const selectedText = getSelectionText(app, fallbackText);
    if (!selectedText) {
        return null;
    }

    const sourceNote = await findCurrentNote(app);
    if (!sourceNote) {
        console.error("Extract to Note: could not locate the current note.");
        await alertUser(app, "Unable to locate the current source note.");
        return null;
    }

    return { selectedText, sourceNote };
}

function buildExtractionPayloads(sourceNote, destinationNote, selectedText) {
    const formattedDate = formatExtractionDate(new Date());
    const sourceNoteLink = buildNoteLink(sourceNote);
    const extractedContent = buildExtractedContent(sourceNoteLink, selectedText, formattedDate);

    const destinationNoteLink = buildNoteLink(destinationNote);
    const replacementText = buildReplacementText(destinationNoteLink, formattedDate);

    return { extractedContent, replacementText };
}

/**
 * Handles the replaceText action to extract the selected content into the top
 * of another note and replace the selection with a dated link to the destination note.
 *
 * @param {object} app - The Amplenote plugin app API object.
 * @param {string} [text] - Plain text selection passed by Amplenote.
 * @returns {Promise<null>} Always resolves to null after completion or cancellation.
 */
export async function handleExtractToNote(app, text) {
    try {
        const context = await prepareExtractionContext(app, text);
        if (!context) {
            return null;
        }

        const destinationNote = await promptDestinationNote(app);
        if (!destinationNote) {
            return null;
        }

        const { extractedContent, replacementText } = buildExtractionPayloads(
            context.sourceNote,
            destinationNote,
            context.selectedText
        );

        await insertNoteContent(app, destinationNote.uuid, extractedContent);
        await replaceSelection(app, replacementText);
    } catch (error) {
        console.error("Extract to Note failed:", error);
        await alertUser(app, `Failed to extract selection: ${error.message}`);
    }

    return null;
}

/**
 * Handles the replaceText action to extract the selected content directly beneath a
 * user-selected header in a destination note without altering existing section content.
 *
 * @param {object} app - The Amplenote plugin app API object.
 * @param {string} [text] - Plain text selection passed by Amplenote.
 * @returns {Promise<null>} Always resolves to null after completion or cancellation.
 */
export async function handleExtractToNoteUnderHeader(app, text) {
    try {
        const context = await prepareExtractionContext(app, text);
        if (!context) {
            return null;
        }

        const destinationNote = await promptDestinationNote(
            app,
            HEADER_DESTINATION_PROMPT_TITLE,
            HEADER_DESTINATION_PROMPT_OPTIONS
        );
        if (!destinationNote) {
            return null;
        }

        const sections = await getNoteSections(app, destinationNote.uuid);
        const headingEntries = extractHeadingSections(sections);
        if (headingEntries.length === 0) {
            const noteLabel =
                typeof destinationNote.name === "string" && destinationNote.name.trim()
                    ? destinationNote.name
                    : UNTITLED_NOTE_NAME;
            await alertUser(app, `No headers found in "${noteLabel}".`);
            return null;
        }

        const headerOptions = buildHeaderSelectOptions(headingEntries);
        const selectedOrdinal = await promptHeaderSelection(
            app,
            destinationNote.name,
            headerOptions
        );
        if (selectedOrdinal === null || selectedOrdinal === undefined) {
            return null;
        }

        const selectedEntry = headingEntries[Number(selectedOrdinal)];
        if (!selectedEntry) {
            return null;
        }

        const { extractedContent, replacementText } = buildExtractionPayloads(
            context.sourceNote,
            destinationNote,
            context.selectedText
        );

        const isSameNote = destinationNote.uuid === context.sourceNote.uuid;
        if (isSameNote) {
            // Replace selection before rewriting the same note so replaceNoteContent does not invalidate the active selection range.
            await replaceSelection(app, replacementText);
        }

        const destinationMarkdown = await getNoteContent(app, destinationNote.uuid);
        if (typeof destinationMarkdown !== "string") {
            await alertUser(app, "Unable to read the destination note content.");
            return null;
        }

        const updatedMarkdown = insertContentUnderHeader(
            destinationMarkdown,
            selectedEntry.section.heading,
            selectedEntry.ordinal,
            extractedContent
        );

        await replaceNoteContent(app, destinationNote.uuid, updatedMarkdown);

        if (!isSameNote) {
            await replaceSelection(app, replacementText);
        }
    } catch (error) {
        console.error("Extract to Note Under Headers failed:", error);
        await alertUser(app, `Failed to extract selection: ${error.message}`);
    }

    return null;
}
