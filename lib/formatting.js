import {
    AMPLENOTE_NOTE_URL_BASE,
    HORIZONTAL_RULE,
    DATE_FORMAT_LOCALE,
    DATE_FORMAT_OPTIONS,
    UNTITLED_NOTE_NAME,
} from "./constants.js";

/**
 * Returns a non-empty note title, falling back to "Untitled Note".
 *
 * @param {string | null | undefined} name - Raw note title from a note handle.
 * @returns {string} Non-empty display title.
 */
export function getNoteDisplayName(name) {
    return typeof name === "string" && name.trim() ? name : UNTITLED_NOTE_NAME;
}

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
    const noteTitle = getNoteDisplayName(note.name);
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
    const headings = collectMarkdownHeadings(lines).map((heading) => ({
        ...heading,
        strippedText: stripInlineMarkdown(heading.text),
    }));
    const targetText = targetHeading.text.trim();
    const strippedTargetText = stripInlineMarkdown(targetText);
    const targetLevel = targetHeading.level;
    const matchesTarget = (heading) =>
        heading.text === targetText || heading.strippedText === strippedTargetText;

    const ordinalMatch = headings[headingOrdinal];
    if (
        ordinalMatch &&
        (!targetLevel || ordinalMatch.level === targetLevel) &&
        matchesTarget(ordinalMatch)
    ) {
        return ordinalMatch.lineIndex;
    }

    const levelAndTextMatch = headings.find(
        (heading) => (!targetLevel || heading.level === targetLevel) && matchesTarget(heading)
    );
    if (levelAndTextMatch) {
        return levelAndTextMatch.lineIndex;
    }

    const textOnlyMatch = headings.find(matchesTarget);
    if (textOnlyMatch) {
        return textOnlyMatch.lineIndex;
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

function getLeadingIndentLength(line) {
    const match = line.match(/^[ \t]*/);
    return match ? match[0].length : 0;
}

function normalizeRelativeBulletLine(line, baseIndentLength) {
    const leadingLen = getLeadingIndentLength(line);
    const relativeLine = line.slice(Math.min(baseIndentLength, leadingLen));
    return relativeLine.trimEnd().replace(/^([ \t]*)[-*+]\s+/, "$1- ");
}

/**
 * Replaces a unique occurrence of selected markdown text in a note's markdown content.
 * Used as a fallback when `app.context.replaceSelection` cannot replace multi-block selections
 * such as bullet lists.
 *
 * @param {string} markdown - Full source note markdown content.
 * @param {string} selectedText - Markdown text of the user's selection.
 * @param {string} replacementText - Replacement text to insert in place of the selection.
 * @returns {{ updatedMarkdown: string, replaced: boolean }} Updated markdown and whether a unique match was replaced.
 */
export function replaceUniqueSelectionInMarkdown(markdown, selectedText, replacementText) {
    if (
        typeof markdown !== "string" ||
        typeof selectedText !== "string" ||
        typeof replacementText !== "string"
    ) {
        return { updatedMarkdown: markdown, replaced: false };
    }

    const lineEnding = markdown.includes("\r\n") ? "\r\n" : "\n";
    const normalizedMarkdown = markdown.replace(/\r\n/g, "\n");
    const candidates = [selectedText.replace(/\r\n/g, "\n")];
    const trimmedCandidate = candidates[0].trim();
    if (trimmedCandidate && trimmedCandidate !== candidates[0]) {
        candidates.push(trimmedCandidate);
    }

    for (const candidate of candidates) {
        if (!candidate) {
            continue;
        }
        const firstIdx = normalizedMarkdown.indexOf(candidate);
        if (firstIdx !== -1 && firstIdx === normalizedMarkdown.lastIndexOf(candidate)) {
            const before = normalizedMarkdown.slice(0, firstIdx);
            const after = normalizedMarkdown.slice(firstIdx + candidate.length);
            const replacedMarkdown = `${before}${replacementText}${after}`;
            return {
                updatedMarkdown:
                    lineEnding === "\r\n"
                        ? replacedMarkdown.replace(/\n/g, "\r\n")
                        : replacedMarkdown,
                replaced: true,
            };
        }
    }

    const rawNeedleLines = trimmedCandidate ? trimmedCandidate.split("\n") : [];
    if (rawNeedleLines.length === 0) {
        return { updatedMarkdown: markdown, replaced: false };
    }

    const needleBaseIndent = getLeadingIndentLength(rawNeedleLines[0]);
    const needleLines = rawNeedleLines.map((line) =>
        normalizeRelativeBulletLine(line, needleBaseIndent)
    );

    const haystackLines = normalizedMarkdown.split("\n");
    const matchStartIndices = [];

    for (let i = 0; i <= haystackLines.length - needleLines.length; i++) {
        const haystackBaseIndent = getLeadingIndentLength(haystackLines[i]);
        let allMatch = true;
        for (let j = 0; j < needleLines.length; j++) {
            if (
                normalizeRelativeBulletLine(haystackLines[i + j], haystackBaseIndent) !==
                needleLines[j]
            ) {
                allMatch = false;
                break;
            }
        }
        if (allMatch) {
            matchStartIndices.push(i);
        }
    }

    if (matchStartIndices.length !== 1) {
        return { updatedMarkdown: markdown, replaced: false };
    }

    const startIdx = matchStartIndices[0];
    const firstMatchedLine = haystackLines[startIdx];
    const indentLength = getLeadingIndentLength(firstMatchedLine);
    const indent = firstMatchedLine.slice(0, indentLength);
    const isIndentedBullet = indentLength > 0 && /^[ \t]*[-*+]\s+/.test(firstMatchedLine);
    const formattedReplacement = isIndentedBullet
        ? `${indent}- ${replacementText}`
        : replacementText;

    const updatedLines = [
        ...haystackLines.slice(0, startIdx),
        formattedReplacement,
        ...haystackLines.slice(startIdx + needleLines.length),
    ];

    return {
        updatedMarkdown: updatedLines.join(lineEnding),
        replaced: true,
    };
}
