import {
    AMPLENOTE_NOTE_URL_BASE,
    HORIZONTAL_RULE,
    DATE_FORMAT_LOCALE,
    DATE_FORMAT_OPTIONS,
    UNTITLED_NOTE_NAME,
} from "./constants.js";

/**
 * Builds an Amplenote markdown link for a note handle.
 *
 * @param {{ name: string | null, uuid: string }} note - Note handle containing name and uuid.
 * @returns {string} Markdown link pointing to the note.
 */
export function buildNoteLink(note) {
    if (!note?.uuid || typeof note.uuid !== "string") {
        throw new Error("Cannot build note link: missing or invalid note uuid.");
    }
    const noteTitle =
        typeof note.name === "string" && note.name.trim() ? note.name : UNTITLED_NOTE_NAME;
    return `[${noteTitle}](${AMPLENOTE_NOTE_URL_BASE}${note.uuid})`;
}

/**
 * Formats an extraction timestamp for display in source and destination notes.
 *
 * @param {Date} date - Timestamp of the extraction.
 * @returns {string} Formatted date-time string without trailing timezone suffix.
 */
export function formatExtractionDate(date) {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
        throw new Error("Cannot format extraction date: expected a valid Date instance.");
    }
    return date.toLocaleString(DATE_FORMAT_LOCALE, DATE_FORMAT_OPTIONS).replace(/,\s\w{3}$/, "");
}

/**
 * Formats the extracted text block to be inserted into the destination note.
 *
 * @param {string} srcNoteLink - Markdown link back to the source note.
 * @param {string} textWithFormatting - Extracted markdown/formatted selection text.
 * @param {Date | string} date - Extraction Date instance or pre-formatted timestamp string.
 * @returns {string} Formatted markdown block ready to insert into the destination note.
 */
export function buildExtractedContent(srcNoteLink, textWithFormatting, date) {
    if (typeof srcNoteLink !== "string" || !srcNoteLink) {
        throw new Error("Cannot build extracted content: missing source note link.");
    }
    if (typeof textWithFormatting !== "string") {
        throw new Error("Cannot build extracted content: extracted text must be a string.");
    }

    const formattedTimestamp =
        typeof date === "string" && date.trim() ? date : formatExtractionDate(date);

    return `
${HORIZONTAL_RULE}
> Below Data was Extracted here From: ${srcNoteLink} on - *${formattedTimestamp}*.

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

/**
 * Filters Amplenote note sections down to sections that begin with a heading.
 *
 * @param {Array<{ heading: { text: string, level?: number } | null, index?: number }>} sections - Raw sections from app.getNoteSections.
 * @returns {Array<{ section: object, ordinal: number }>} Heading sections paired with their 0-based heading ordinal.
 */
export function extractHeadingSections(sections) {
    if (!Array.isArray(sections)) {
        return [];
    }

    const headingEntries = [];
    for (const section of sections) {
        if (section?.heading && typeof section.heading.text === "string") {
            headingEntries.push({
                section,
                ordinal: headingEntries.length,
            });
        }
    }
    return headingEntries;
}

/**
 * Builds select prompt options from heading section entries, disambiguating duplicate headings.
 *
 * @param {Array<{ section: { heading: { text: string, level?: number } }, ordinal: number }>} headingEntries - Heading entries from extractHeadingSections.
 * @returns {Array<{ label: string, value: string }>} Prompt select options.
 */
export function buildHeaderSelectOptions(headingEntries) {
    if (!Array.isArray(headingEntries)) {
        return [];
    }

    const counts = new Map();
    for (const { section } of headingEntries) {
        const level = section.heading.level || 1;
        const key = `${level}:${section.heading.text}`;
        counts.set(key, (counts.get(key) || 0) + 1);
    }

    const seen = new Map();
    return headingEntries.map(({ section, ordinal }) => {
        const level = Math.max(1, Math.min(6, section.heading.level || 1));
        const text = section.heading.text;
        const key = `${level}:${text}`;
        const occurrence = (seen.get(key) || 0) + 1;
        seen.set(key, occurrence);

        const prefix = "#".repeat(level);
        const suffix = counts.get(key) > 1 ? ` (${occurrence})` : "";
        return {
            label: `${prefix} ${text}${suffix}`,
            value: String(ordinal),
        };
    });
}

function normalizeHeadingLineText(rawText) {
    return rawText
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/\s+#+\s*$/, "")
        .trim();
}

function collectMarkdownHeadings(lines) {
    const headings = [];
    let fence = null;

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
        if (fenceMatch) {
            const marker = fenceMatch[1];
            if (!fence) {
                fence = { char: marker[0], length: marker.length };
                continue;
            }
            if (marker[0] === fence.char && marker.length >= fence.length) {
                fence = null;
                continue;
            }
        }
        if (fence) {
            continue;
        }

        const headingMatch = line.match(/^(#{1,6})\s+(.+)$/);
        if (headingMatch) {
            headings.push({
                lineIndex: i,
                level: headingMatch[1].length,
                text: normalizeHeadingLineText(headingMatch[2]),
            });
        }
    }

    return headings;
}

function stripInlineMarkdown(text) {
    return text
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/[*_`~]/g, "")
        .trim();
}

function findHeadingLineIndex(lines, targetHeading, headingOrdinal) {
    const headings = collectMarkdownHeadings(lines);
    const targetText = targetHeading.text.trim();
    const strippedTargetText = stripInlineMarkdown(targetText);
    const targetLevel = targetHeading.level;

    const ordinalMatch = headings[headingOrdinal];
    if (
        ordinalMatch &&
        (!targetLevel || ordinalMatch.level === targetLevel) &&
        (ordinalMatch.text === targetText ||
            stripInlineMarkdown(ordinalMatch.text) === strippedTargetText)
    ) {
        return ordinalMatch.lineIndex;
    }

    const exactMatch = headings.find(
        (heading) =>
            (!targetLevel || heading.level === targetLevel) &&
            (heading.text === targetText ||
                stripInlineMarkdown(heading.text) === strippedTargetText)
    );
    if (exactMatch) {
        return exactMatch.lineIndex;
    }

    const textMatch = headings.find(
        (heading) =>
            heading.text === targetText || stripInlineMarkdown(heading.text) === strippedTargetText
    );
    if (textMatch) {
        return textMatch.lineIndex;
    }

    throw new Error(`Could not locate header "${targetText}" in destination note.`);
}

/**
 * Inserts extracted content immediately below the targeted heading line without modifying
 * any existing content under that heading or elsewhere in the note.
 *
 * @param {string} markdown - Full destination note markdown content.
 * @param {{ text: string, level?: number }} targetHeading - Heading metadata from the selected section.
 * @param {number} headingOrdinal - 0-based ordinal of the heading in the note.
 * @param {string} contentToInsert - Formatted markdown block to insert below the heading.
 * @returns {string} Updated note markdown with content inserted directly beneath the heading.
 */
export function insertContentUnderHeader(
    markdown,
    targetHeading,
    headingOrdinal,
    contentToInsert
) {
    if (typeof markdown !== "string") {
        throw new Error("Cannot insert under header: destination note content must be a string.");
    }
    if (!targetHeading || typeof targetHeading.text !== "string") {
        throw new Error("Cannot insert under header: missing target heading metadata.");
    }
    if (!Number.isInteger(headingOrdinal) || headingOrdinal < 0) {
        throw new Error("Cannot insert under header: invalid heading ordinal.");
    }
    if (typeof contentToInsert !== "string") {
        throw new Error("Cannot insert under header: content to insert must be a string.");
    }

    const lineEnding = markdown.includes("\r\n") ? "\r\n" : "\n";
    const lines = markdown.split(/\r?\n/);
    const headingLineIndex = findHeadingLineIndex(lines, targetHeading, headingOrdinal);

    const normalizedBlock = contentToInsert.trim().replace(/\r?\n/g, lineEnding);
    const before = lines.slice(0, headingLineIndex + 1);
    const after = lines.slice(headingLineIndex + 1);

    const updatedLines = [...before, "", normalizedBlock];
    if (after.length > 0) {
        if (after[0] !== "") {
            updatedLines.push("");
        }
        updatedLines.push(...after);
    }

    return updatedLines.join(lineEnding);
}
