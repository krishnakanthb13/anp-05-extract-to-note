import {
    HEADER_DESTINATION_PROMPT_TITLE,
    HEADER_DESTINATION_PROMPT_OPTIONS,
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
    getNoteDisplayName,
    buildNoteLink,
    formatExtractionDate,
    buildExtractedContent,
    buildReplacementText,
    extractHeadingSections,
    buildHeaderSelectOptions,
    insertContentUnderHeader,
    replaceUniqueSelectionInMarkdown,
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

async function applySourceReplacement(app, sourceNoteUuid, selectedText, replacementText) {
    try {
        const replaced = await replaceSelection(app, replacementText);
        if (replaced !== false) {
            return null;
        }
    } catch (error) {
        console.warn(
            "replaceSelection failed; attempting note-content replacement fallback:",
            error
        );
    }

    // Fallback for multi-block selections (e.g., bullet lists) where app.context.replaceSelection
    // returns false or throws because the selection spans list nodes.
    try {
        const sourceMarkdown = await getNoteContent(app, sourceNoteUuid);
        if (typeof sourceMarkdown === "string") {
            const { updatedMarkdown, replaced } = replaceUniqueSelectionInMarkdown(
                sourceMarkdown,
                selectedText,
                replacementText
            );
            if (replaced) {
                await replaceNoteContent(app, sourceNoteUuid, updatedMarkdown);
                return null;
            }
        }
    } catch (fallbackError) {
        console.warn(
            "Note-content replacement fallback failed; returning replacementText:",
            fallbackError
        );
    }

    return replacementText;
}

/**
 * Handles the replaceText action to extract the selected content into the top
 * of another note and replace the selection with a dated link to the destination note.
 *
 * @param {object} app - The Amplenote plugin app API object.
 * @param {string} [text] - Plain text selection passed by Amplenote.
 * @returns {Promise<string | null>} Null when replaceSelection handled replacement, or replacement text fallback.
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
        return await applySourceReplacement(
            app,
            context.sourceNote.uuid,
            context.selectedText,
            replacementText
        );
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
 * @returns {Promise<string | null>} Null when replaceSelection handled replacement, or replacement text fallback.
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
            await alertUser(app, `No headers found in "${getNoteDisplayName(destinationNote.name)}".`);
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

        const parsedOrdinal =
            typeof selectedOrdinal === "number"
                ? selectedOrdinal
                : typeof selectedOrdinal === "string" && /^\d+$/.test(selectedOrdinal.trim())
                  ? Number.parseInt(selectedOrdinal.trim(), 10)
                  : -1;
        const selectedEntry = headingEntries[parsedOrdinal];
        if (!selectedEntry) {
            return null;
        }

        const { extractedContent, replacementText } = buildExtractionPayloads(
            context.sourceNote,
            destinationNote,
            context.selectedText
        );

        const initialDestinationMarkdown = await getNoteContent(app, destinationNote.uuid);
        if (typeof initialDestinationMarkdown !== "string") {
            await alertUser(app, "Unable to read the destination note content.");
            return null;
        }

        const isSameNote = destinationNote.uuid === context.sourceNote.uuid;
        let sameNoteFallback = null;
        if (isSameNote) {
            // Replace selection before rewriting the same note so replaceNoteContent does not invalidate the active selection range.
            sameNoteFallback = await applySourceReplacement(
                app,
                context.sourceNote.uuid,
                context.selectedText,
                replacementText
            );
        }

        const destinationMarkdown = isSameNote
            ? ((await getNoteContent(app, destinationNote.uuid)) ?? initialDestinationMarkdown)
            : initialDestinationMarkdown;

        const updatedMarkdown = insertContentUnderHeader(
            destinationMarkdown,
            selectedEntry.section.heading,
            selectedEntry.ordinal,
            extractedContent
        );

        await replaceNoteContent(app, destinationNote.uuid, updatedMarkdown);

        if (isSameNote) {
            return sameNoteFallback;
        }

        return await applySourceReplacement(
            app,
            context.sourceNote.uuid,
            context.selectedText,
            replacementText
        );
    } catch (error) {
        console.error("Extract to Note Under Headers failed:", error);
        await alertUser(app, `Failed to extract selection: ${error.message}`);
    }

    return null;
}
