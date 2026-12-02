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
 * Escapes Markdown link-text brackets/backslashes and flattens newlines in note titles.
 *
 * @param {string} text - Raw note title text.
 * @returns {string} Escaped single-line link label.
 */
function escapeMarkdownLinkText(text) {
    return text
        .replace(/\\/g, "\\\\")
        .replace(/[[\]]/g, (match) => `\\${match}`)
        .replace(/[\r\n]+/g, " ")
        .trim();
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
    const noteTitle = escapeMarkdownLinkText(getNoteDisplayName(note.name));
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
    return date.toLocaleString(DATE_FORMAT_LOCALE, DATE_FORMAT_OPTIONS);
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
 * Prepends an extraction block to a note's markdown, mirroring the "insert at top"
 * behavior of `app.insertNoteContent` but purely (no side effects) so same-note
 * extraction can be applied in a single atomic rewrite.
 *
 * @param {string} markdown - Existing note markdown.
 * @param {string} extractedBlock - Output of buildExtractedContent.
 * @returns {string} Markdown with the block placed at the very top.
 */
export function prependExtractedContent(markdown, extractedBlock) {
    if (typeof markdown !== "string") {
        throw new Error("Cannot prepend extracted content: note content must be a string.");
    }
    if (typeof extractedBlock !== "string") {
        throw new Error("Cannot prepend extracted content: block must be a string.");
    }
    const lineEnding = detectLineEnding(markdown);
    const normalizedBlock = extractedBlock.replace(/\r\n|\r|\n/g, lineEnding).trim();
    if (!normalizedBlock) {
        return markdown;
    }
    return `${normalizedBlock}${lineEnding}${lineEnding}${markdown}`;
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

    const resolveLevel = (heading) => Math.max(1, Math.min(6, heading.level || 1));

    const counts = new Map();
    for (const { section } of headingEntries) {
        const key = `${resolveLevel(section.heading)}:${section.heading.text}`;
        counts.set(key, (counts.get(key) || 0) + 1);
    }

    const seen = new Map();
    return headingEntries.map(({ section, ordinal }) => {
        const level = resolveLevel(section.heading);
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

/**
 * Strips Amplenote HTML comment annotations and trailing ATX closing hashes from a heading.
 *
 * @param {string} rawText - Raw heading text extracted from a Markdown line.
 * @returns {string} Normalized heading text.
 */
function normalizeHeadingLineText(rawText) {
    return rawText
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/\s+#+\s*$/, "")
        .trim();
}

// A "===" underline marks a setext h1. We intentionally do NOT treat a "---" underline as a
// setext heading: Amplenote uses "---" as a horizontal-rule section divider, so classifying it
// as a heading would desync the ordinal count from app.getNoteSections.
const SETEXT_UNDERLINE_PATTERN = /^\s{0,3}=+\s*$/;
const ATX_HEADING_PATTERN = /^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/;
const LINE_BREAK_PATTERN = /\r\n|\r|\n/;

/**
 * Detects the dominant line ending of a markdown string (CRLF, lone CR, or LF).
 *
 * @param {string} markdown - Markdown content.
 * @returns {"\r\n" | "\r" | "\n"} The line ending to use when rebuilding the string.
 */
export function detectLineEnding(markdown) {
    if (markdown.includes("\r\n")) {
        return "\r\n";
    }
    if (markdown.includes("\r")) {
        return "\r";
    }
    return "\n";
}

/**
 * Splits Markdown content into lines across CRLF, lone CR, and LF line endings.
 *
 * @param {string} markdown - Markdown content to split.
 * @returns {string[]} Array of lines.
 */
function splitMarkdownLines(markdown) {
    return markdown.split(LINE_BREAK_PATTERN);
}

/**
 * Returns a boolean-per-line mask where `true` means the line is inside (or opens/closes)
 * a fenced code block and therefore must not be treated as prose. Handles mismatched fences
 * by only closing on a fence of the same character with at least the same length.
 *
 * @param {string[]} lines - Note lines.
 * @returns {boolean[]} Mask parallel to `lines`.
 */
export function buildCodeFenceMask(lines) {
    const mask = new Array(lines.length).fill(false);
    let fence = null;

    for (let i = 0; i < lines.length; i++) {
        const fenceMatch = lines[i].match(/^\s*(`{3,}|~{3,})/);
        if (fenceMatch) {
            const marker = fenceMatch[1];
            mask[i] = true;
            if (!fence) {
                fence = { char: marker[0], length: marker.length };
                continue;
            }
            if (marker[0] === fence.char && marker.length >= fence.length) {
                fence = null;
            }
            continue;
        }
        mask[i] = fence !== null;
    }

    return mask;
}

/**
 * Collects ATX and `===` setext headings outside fenced code blocks in document order.
 *
 * @param {string[]} lines - Markdown note lines.
 * @returns {Array<{ lineIndex: number, level: number, text: string }>} Parsed heading descriptors.
 */
function collectMarkdownHeadings(lines) {
    const headings = [];
    const fenceMask = buildCodeFenceMask(lines);

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (fenceMask[i]) {
            continue;
        }

        const headingMatch = line.match(ATX_HEADING_PATTERN);
        if (headingMatch) {
            headings.push({
                lineIndex: i,
                level: headingMatch[1].length,
                text: normalizeHeadingLineText(headingMatch[2]),
            });
            continue;
        }

        // Setext h1: a non-empty text line underlined by "===".
        if (SETEXT_UNDERLINE_PATTERN.test(line) && i > 0) {
            const textLine = lines[i - 1];
            const isBlank = textLine.trim() === "";
            const looksLikeAtx = ATX_HEADING_PATTERN.test(textLine);
            const isUnderline = SETEXT_UNDERLINE_PATTERN.test(textLine);
            if (!isBlank && !looksLikeAtx && !isUnderline) {
                headings.push({
                    // Splice after the underline line so the heading stays intact.
                    lineIndex: i,
                    level: 1,
                    text: normalizeHeadingLineText(textLine),
                });
            }
        }
    }

    return headings;
}

/**
 * Strips inline Markdown links and emphasis markers from heading text for tolerant matching.
 *
 * @param {string} text - Heading text that may contain inline Markdown.
 * @returns {string} Plain-text representation of the heading.
 */
function stripInlineMarkdown(text) {
    return text
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/[*_`~]/g, "")
        .trim();
}

/**
 * Resolves the 0-based line index of the targeted heading, preferring exact ordinal match
 * before falling back to level+text and text-only matches.
 *
 * @param {string[]} lines - Note lines.
 * @param {{ text: string, level?: number }} targetHeading - Target heading descriptor.
 * @param {number} headingOrdinal - 0-based heading index returned by `extractHeadingSections`.
 * @returns {number} 0-based line index of the matching heading.
 */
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
 * Extracts the provenance attribution line from a formatted extraction block so callers can
 * detect duplicates (idempotency guard).
 *
 * @param {string} formattedBlock - Output of buildExtractedContent.
 * @returns {string} The `> Below Data was Extracted ...` line, or "" when absent.
 */
export function extractProvenanceLine(formattedBlock) {
    if (typeof formattedBlock !== "string") {
        return "";
    }
    const match = formattedBlock.match(/^>\s*Below Data was Extracted.*$/m);
    return match ? match[0].trim() : "";
}

/**
 * Returns true when the note already contains this exact extraction, i.e. both the
 * timestamp-independent provenance signature AND the extracted body text are present.
 *
 * Requiring the body text prevents a *different* selection from the same source note to the
 * same destination from being treated as a duplicate.
 *
 * @param {string} markdown - Note markdown.
 * @param {string} provenanceLine - Line produced by extractProvenanceLine.
 * @param {string} [bodyText] - The extracted selection text, if available.
 * @returns {boolean} Whether this exact extraction is already present.
 */
export function containsProvenanceLine(markdown, provenanceLine, bodyText) {
    if (typeof markdown !== "string" || typeof provenanceLine !== "string" || !provenanceLine) {
        return false;
    }
    // Match on the timestamp-independent signature so a duplicate extraction performed at a
    // different time is still detected.
    const signature = provenanceLine.split(/\s+on\s+-\s+\*/)[0].trim() || provenanceLine;
    if (!markdown.includes(signature)) {
        return false;
    }
    if (typeof bodyText === "string" && bodyText.trim()) {
        return markdown.includes(bodyText.trim());
    }
    return true;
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

    const lineEnding = detectLineEnding(markdown);
    const lines = splitMarkdownLines(markdown);
    const headingLineIndex = findHeadingLineIndex(lines, targetHeading, headingOrdinal);

    const normalizedBlock = contentToInsert.trim().replace(/\r\n|\r|\n/g, lineEnding);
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

/**
 * Returns the number of leading space/tab characters on a line.
 *
 * @param {string} line - Single Markdown line.
 * @returns {number} Leading whitespace character count.
 */
function getLeadingIndentLength(line) {
    const match = line.match(/^[ \t]*/);
    return match ? match[0].length : 0;
}

/**
 * Strips a common indentation prefix and normalizes bullet markers (`*`, `-`, `+`) to `- `.
 *
 * @param {string} line - Single Markdown line.
 * @param {number} baseIndentLength - Base indentation prefix length to strip.
 * @returns {string} Normalized line preserving relative indentation.
 */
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

    const lineEnding = detectLineEnding(markdown);
    const normalizedMarkdown = markdown.replace(/\r\n|\r/g, "\n");
    const rawHaystackLines = normalizedMarkdown.split("\n");
    const fenceMask = buildCodeFenceMask(rawHaystackLines);
    const candidates = [selectedText.replace(/\r\n|\r/g, "\n")];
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
            const startLine = normalizedMarkdown.slice(0, firstIdx).split("\n").length - 1;
            const endLine = normalizedMarkdown
                .slice(0, firstIdx + candidate.length)
                .split("\n").length - 1;
            let spansFence = false;
            for (let line = startLine; line <= endLine; line++) {
                if (fenceMask[line]) {
                    spansFence = true;
                    break;
                }
            }
            if (!spansFence) {
                const before = normalizedMarkdown.slice(0, firstIdx);
                const after = normalizedMarkdown.slice(firstIdx + candidate.length);
                const replacedMarkdown = `${before}${replacementText}${after}`;
                return {
                    updatedMarkdown: replacedMarkdown.replace(/\n/g, lineEnding),
                    replaced: true,
                };
            }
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

    const haystackLines = rawHaystackLines;
    const matchStartIndices = [];

    for (let i = 0; i <= haystackLines.length - needleLines.length; i++) {
        let coversFence = false;
        for (let j = 0; j < needleLines.length; j++) {
            if (fenceMask[i + j]) {
                coversFence = true;
                break;
            }
        }
        if (coversFence) {
            continue;
        }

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
