import {
    AMPLENOTE_NOTE_URL_BASE,
    HORIZONTAL_RULE,
    DATE_FORMAT_LOCALE,
    DATE_FORMAT_OPTIONS,
} from "./constants.js";

/**
 * Builds an Amplenote markdown link for a note handle.
 *
 * @param {{ name: string, uuid: string }} note - Note handle containing name and uuid.
 * @returns {string} Markdown link pointing to the note.
 */
export function buildNoteLink(note) {
    if (!note?.uuid || typeof note.uuid !== "string") {
        throw new Error("Cannot build note link: missing or invalid note uuid.");
    }
    const noteTitle = typeof note.name === "string" ? note.name : "";
    return `[${noteTitle}](${AMPLENOTE_NOTE_URL_BASE}${note.uuid})`;
}

/**
 * Formats an extraction timestamp for display in the source note replacement text.
 *
 * @param {Date} date - Timestamp of the extraction.
 * @returns {string} Formatted date-time string without trailing timezone abbreviation.
 */
export function formatExtractionDate(date) {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
        throw new Error("Cannot format extraction date: expected a valid Date instance.");
    }
    return date.toLocaleString(DATE_FORMAT_LOCALE, DATE_FORMAT_OPTIONS).replace(/,\s\w{3}$/, "");
}

/**
 * Formats the extracted text block to be appended to the destination note.
 *
 * @param {string} srcNoteLink - Markdown link back to the source note.
 * @param {string} textWithFormatting - Extracted markdown/formatted selection text.
 * @param {Date} date - Timestamp of the extraction.
 * @returns {string} Formatted markdown block ready to insert into the destination note.
 */
export function buildExtractedContent(srcNoteLink, textWithFormatting, date) {
    if (typeof srcNoteLink !== "string" || !srcNoteLink) {
        throw new Error("Cannot build extracted content: missing source note link.");
    }
    if (typeof textWithFormatting !== "string") {
        throw new Error("Cannot build extracted content: extracted text must be a string.");
    }
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
        throw new Error("Cannot build extracted content: expected a valid Date instance.");
    }

    return `
${HORIZONTAL_RULE}
> Below Data was Extracted here From: ${srcNoteLink} on - *${date}*.

${textWithFormatting}

${HORIZONTAL_RULE}

`;
}

/**
 * Builds the replacement link string inserted in the source note.
 *
 * @param {string} destNoteLink - Markdown link to the destination note.
 * @param {string} formattedDate - Pre-formatted extraction timestamp string.
 * @returns {string} Replacement text for the source selection.
 */
export function buildReplacementText(destNoteLink, formattedDate) {
    if (typeof destNoteLink !== "string" || !destNoteLink) {
        throw new Error("Cannot build replacement text: missing destination note link.");
    }
    if (typeof formattedDate !== "string" || !formattedDate) {
        throw new Error("Cannot build replacement text: missing formatted date.");
    }

    return `TO: ${destNoteLink} and Data was Extracted on *${formattedDate}*.`;
}
