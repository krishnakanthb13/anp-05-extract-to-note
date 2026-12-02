import {
    HEADER_DESTINATION_PROMPT_TITLE,
    HEADER_DESTINATION_PROMPT_OPTIONS,
    MAX_NOTE_CONTENT_LENGTH,
    MAX_NOTE_MARKDOWN_LENGTH,
    NOTE_WRITE_OPTIONS,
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
    extractProvenanceLine,
    containsProvenanceLine,
    prependExtractedContent,
} from "./formatting.js";

/**
 * Reads the active editor selection and resolves the current source note handle.
 *
 * @param {object} app - The Amplenote plugin app API object.
 * @param {string} [fallbackText] - Plain text fallback passed to `replaceText`.
 * @returns {Promise<{ selectedText: string, sourceNote: { name: string | null, uuid: string } } | null>}
 *   Extraction context, or `null` when selection is empty or source note is missing.
 */
async function prepareExtractionContext(app, fallbackText) {
    const selectedText = getSelectionText(app, fallbackText);
    if (!selectedText || !selectedText.trim()) {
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

/**
 * Builds both the destination Markdown extraction block and the source replacement link.
 *
 * @param {{ name: string | null, uuid: string }} sourceNote - Source note handle.
 * @param {{ name: string | null, uuid: string }} destinationNote - Destination note handle.
 * @param {string} selectedText - Highlighted Markdown selection text.
 * @returns {{ extractedContent: string, replacementText: string }} Formatted payloads.
 */
function buildExtractionPayloads(sourceNote, destinationNote, selectedText) {
    const formattedDate = formatExtractionDate(new Date());
    const sourceNoteLink = buildNoteLink(sourceNote);
    const extractedContent = buildExtractedContent(sourceNoteLink, selectedText, formattedDate);

    const destinationNoteLink = buildNoteLink(destinationNote);
    const replacementText = buildReplacementText(destinationNoteLink, formattedDate);

    return { extractedContent, replacementText };
}

/**
 * Replaces the source selection with `replacementText`, preferring the editor's
 * `replaceSelection` and falling back to a note-content rewrite for multi-block selections.
 *
 * @param {object} app - The Amplenote plugin app API object.
 * @param {string} sourceNoteUuid - UUID of the source note.
 * @param {string} selectedText - Original highlighted selection text.
 * @param {string} replacementText - Dated destination link string.
 * @returns {Promise<{ handled: boolean, replacementText: string | null }>}
 *   `handled: true` when the selection was replaced (nothing further to return to Amplenote);
 *   `handled: false` when callers must surface `replacementText` as the action's return value.
 */
async function applySourceReplacement(app, sourceNoteUuid, selectedText, replacementText) {
    try {
        const replaced = await replaceSelection(app, replacementText);
        if (replaced !== false) {
            return { handled: true, replacementText: null };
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
                const wrote = await replaceNoteContent(
                    app,
                    sourceNoteUuid,
                    updatedMarkdown,
                    NOTE_WRITE_OPTIONS
                );
                if (wrote === false) {
                    console.warn(
                        "Note-content replacement fallback was rejected by the API (not written)."
                    );
                } else {
                    return { handled: true, replacementText: null };
                }
            }
        }
    } catch (fallbackError) {
        console.warn(
            "Note-content replacement fallback failed; returning replacementText:",
            fallbackError
        );
    }

    return { handled: false, replacementText };
}

/**
 * Throws an Error when a Markdown payload exceeds Amplenote's per-call character cap.
 *
 * @param {string} content - Markdown payload to validate.
 * @param {string} label - Descriptive label used in the error message.
 * @param {number} [limit=MAX_NOTE_CONTENT_LENGTH] - Maximum allowed character count.
 * @returns {void}
 */
function assertWithinContentLimit(content, label, limit = MAX_NOTE_CONTENT_LENGTH) {
    if (typeof content === "string" && content.length > limit) {
        throw new Error(
            `${label} is ${content.length} characters, exceeding Amplenote's ` +
                `${limit}-character write limit. Select less text.`
        );
    }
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
        assertWithinContentLimit(extractedContent, "Extracted content");

        const destinationMarkdown = await getNoteContent(app, destinationNote.uuid);

        // Idempotency guard: skip a duplicate insert of the same extraction block.
        if (
            typeof destinationMarkdown === "string" &&
            containsProvenanceLine(
                destinationMarkdown,
                extractProvenanceLine(extractedContent),
                context.selectedText
            )
        ) {
            await alertUser(app, "This selection was already extracted to that note.");
            return null;
        }

        const isSameNote = destinationNote.uuid === context.sourceNote.uuid;
        if (isSameNote) {
            // Single atomic rewrite. Inserting via insertNoteContent first would duplicate the
            // selected text (block + original), so the selection fallback could no longer match
            // uniquely. Instead: replace the selection inside the note text, then prepend the
            // block, then write once.
            if (typeof destinationMarkdown !== "string") {
                await alertUser(app, "Unable to read the note content.");
                return null;
            }
            const { updatedMarkdown: selectionReplaced, replaced } =
                replaceUniqueSelectionInMarkdown(
                    destinationMarkdown,
                    context.selectedText,
                    replacementText
                );
            if (!replaced) {
                await alertUser(
                    app,
                    "Could not uniquely locate your selection in this note, so nothing was changed."
                );
                return null;
            }

            const finalMarkdown = prependExtractedContent(selectionReplaced, extractedContent);
            assertWithinContentLimit(finalMarkdown, "Updated note content", MAX_NOTE_MARKDOWN_LENGTH);

            const wrote = await replaceNoteContent(
                app,
                destinationNote.uuid,
                finalMarkdown,
                NOTE_WRITE_OPTIONS
            );
            if (wrote === false) {
                await alertUser(
                    app,
                    "The note could not be updated, so your selection was left unchanged."
                );
            }
            return null;
        }

        // Cross-note, destination-first. Inserting before replacing the selection keeps the
        // source untouched if the insert fails.
        await insertNoteContent(app, destinationNote.uuid, extractedContent);
        const sourceResult = await applySourceReplacement(
            app,
            context.sourceNote.uuid,
            context.selectedText,
            replacementText
        );
        return sourceResult.replacementText;
    } catch (error) {
        console.error("Extract to Note failed:", error);
        await alertUser(app, "Failed to extract selection. Please try again.");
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
        assertWithinContentLimit(extractedContent, "Extracted content");

        const destinationMarkdown = await getNoteContent(app, destinationNote.uuid);
        if (typeof destinationMarkdown !== "string") {
            await alertUser(app, "Unable to read the destination note content.");
            return null;
        }

        // Idempotency guard: skip a duplicate insert of the same extraction block.
        if (
            containsProvenanceLine(
                destinationMarkdown,
                extractProvenanceLine(extractedContent),
                context.selectedText
            )
        ) {
            await alertUser(app, "This selection was already extracted to that note.");
            return null;
        }

        const isSameNote = destinationNote.uuid === context.sourceNote.uuid;
        if (isSameNote) {
            // Single atomic rewrite: replace the selection inside the note text first, then
            // splice the extracted block under the header, then write once. This avoids mixing
            // the editor selection mutation with a full-note rewrite (no stale re-read, and
            // insertContentUnderHeader is computed before anything is mutated).
            const { updatedMarkdown: selectionReplaced, replaced } =
                replaceUniqueSelectionInMarkdown(
                    destinationMarkdown,
                    context.selectedText,
                    replacementText
                );
            if (!replaced) {
                await alertUser(
                    app,
                    "Could not uniquely locate your selection in this note, so nothing was changed."
                );
                return null;
            }

            const finalMarkdown = insertContentUnderHeader(
                selectionReplaced,
                selectedEntry.section.heading,
                selectedEntry.ordinal,
                extractedContent
            );
            assertWithinContentLimit(finalMarkdown, "Updated note content", MAX_NOTE_MARKDOWN_LENGTH);

            const wrote = await replaceNoteContent(
                app,
                destinationNote.uuid,
                finalMarkdown,
                NOTE_WRITE_OPTIONS
            );
            if (wrote === false) {
                await alertUser(
                    app,
                    "The note could not be updated, so your selection was left unchanged."
                );
            }
            return null;
        }

        // Cross-note: compute the splice BEFORE mutating anything. insertContentUnderHeader can
        // throw (e.g. when the raw-markdown heading scan cannot find the target), and we must not
        // have already replaced the source selection at that point.
        const updatedMarkdown = insertContentUnderHeader(
            destinationMarkdown,
            selectedEntry.section.heading,
            selectedEntry.ordinal,
            extractedContent
        );
        assertWithinContentLimit(updatedMarkdown, "Updated note content", MAX_NOTE_MARKDOWN_LENGTH);

        const wrote = await replaceNoteContent(
            app,
            destinationNote.uuid,
            updatedMarkdown,
            NOTE_WRITE_OPTIONS
        );
        if (wrote === false) {
            await alertUser(
                app,
                "The destination note could not be updated, so your selection was left unchanged."
            );
            return null;
        }

        const sourceResult = await applySourceReplacement(
            app,
            context.sourceNote.uuid,
            context.selectedText,
            replacementText
        );
        return sourceResult.replacementText;
    } catch (error) {
        console.error("Extract to Note Under Headers failed:", error);
        await alertUser(app, "Failed to extract selection. Please try again.");
    }

    return null;
}
