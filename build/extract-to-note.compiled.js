(() => {
// anp-05-extract-to-note/lib/constants.js
var AMPLENOTE_NOTE_URL_BASE = "https://www.amplenote.com/notes/";
var HORIZONTAL_RULE = "---";
var DATE_FORMAT_LOCALE = "en-US";
var UNTITLED_NOTE_NAME = "Untitled Note";
var DATE_FORMAT_OPTIONS = {
  weekday: "short",
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false
};
var DESTINATION_PROMPT_TITLE = "Extract your selection to a New Note! Formatted!";
var DESTINATION_PROMPT_OPTIONS = {
  inputs: [
    {
      label: "Select the note to transfer the selected Text!",
      placeholder: "Start typing the Note Name!",
      type: "note"
    }
  ]
};
var HEADER_DESTINATION_PROMPT_TITLE = "Extract your selection under a Header!";
var HEADER_DESTINATION_PROMPT_OPTIONS = {
  inputs: [
    {
      label: "Select the destination note",
      placeholder: "Start typing the Note Name!",
      type: "note"
    }
  ],
  primaryAction: {
    label: "Next"
  }
};
var HEADER_SELECT_INPUT_LABEL = "Select the header to insert under";

// anp-05-extract-to-note/lib/amplenoteApi.js
function normalizePromptValue(result) {
  if (result === null || result === void 0) {
    return null;
  }
  return Array.isArray(result) ? result[0] ?? null : result;
}
function validateNoteUuid(noteUuid, actionName) {
  if (!noteUuid || typeof noteUuid !== "string") {
    throw new Error(`Cannot ${actionName}: missing or invalid note UUID.`);
  }
}
function getSelectionText(app, fallbackText = "") {
  const selectionContent = app?.context?.selectionContent;
  if (selectionContent !== null && selectionContent !== void 0) {
    const formatted = selectionContent.toLocaleString();
    if (formatted) {
      return formatted;
    }
  }
  return typeof fallbackText === "string" ? fallbackText : "";
}
async function findCurrentNote(app) {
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
async function promptDestinationNote(app, title = DESTINATION_PROMPT_TITLE, options = DESTINATION_PROMPT_OPTIONS) {
  try {
    const result = await app.prompt(title, options);
    return normalizePromptValue(result);
  } catch (error) {
    console.error("Failed to prompt for destination note:", error);
    throw error;
  }
}
async function promptHeaderSelection(app, noteName, headerOptions) {
  if (!Array.isArray(headerOptions) || headerOptions.length === 0) {
    throw new Error("Cannot prompt for header selection: no header options provided.");
  }
  const displayName = typeof noteName === "string" && noteName.trim() ? noteName : UNTITLED_NOTE_NAME;
  try {
    const result = await app.prompt(`Select a header in "${displayName}"`, {
      inputs: [
        {
          label: HEADER_SELECT_INPUT_LABEL,
          type: "select",
          options: headerOptions
        }
      ]
    });
    return normalizePromptValue(result);
  } catch (error) {
    console.error("Failed to prompt for destination header:", error);
    throw error;
  }
}
async function getNoteSections(app, noteUuid) {
  validateNoteUuid(noteUuid, "get note sections");
  try {
    const sections = await app.getNoteSections({ uuid: noteUuid });
    return Array.isArray(sections) ? sections : [];
  } catch (error) {
    console.error(`Failed to get sections for note ${noteUuid}:`, error);
    throw error;
  }
}
async function getNoteContent(app, noteUuid) {
  validateNoteUuid(noteUuid, "get note content");
  try {
    return await app.getNoteContent({ uuid: noteUuid });
  } catch (error) {
    console.error(`Failed to get content for note ${noteUuid}:`, error);
    throw error;
  }
}
async function insertNoteContent(app, noteUuid, content) {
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
async function replaceNoteContent(app, noteUuid, content, options) {
  validateNoteUuid(noteUuid, "replace note content");
  if (typeof content !== "string") {
    throw new Error("Cannot replace note content: content must be a string.");
  }
  try {
    return options ? await app.replaceNoteContent({ uuid: noteUuid }, content, options) : await app.replaceNoteContent({ uuid: noteUuid }, content);
  } catch (error) {
    console.error(`Failed to replace content for note ${noteUuid}:`, error);
    throw error;
  }
}
async function replaceSelection(app, content) {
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
async function alertUser(app, message) {
  try {
    if (typeof app?.alert === "function") {
      await app.alert(message);
    }
  } catch (error) {
    console.error("Failed to display alert:", error);
  }
}

// anp-05-extract-to-note/lib/formatting.js
function buildNoteLink(note) {
  if (!note?.uuid || typeof note.uuid !== "string") {
    throw new Error("Cannot build note link: missing or invalid note uuid.");
  }
  const noteTitle = typeof note.name === "string" && note.name.trim() ? note.name : UNTITLED_NOTE_NAME;
  return `[${noteTitle}](${AMPLENOTE_NOTE_URL_BASE}${note.uuid})`;
}
function formatExtractionDate(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    throw new Error("Cannot format extraction date: expected a valid Date instance.");
  }
  return date.toLocaleString(DATE_FORMAT_LOCALE, DATE_FORMAT_OPTIONS).replace(/,\s\w{3}$/, "");
}
function buildExtractedContent(srcNoteLink, textWithFormatting, date) {
  if (typeof srcNoteLink !== "string" || !srcNoteLink) {
    throw new Error("Cannot build extracted content: missing source note link.");
  }
  if (typeof textWithFormatting !== "string") {
    throw new Error("Cannot build extracted content: extracted text must be a string.");
  }
  const formattedTimestamp = typeof date === "string" && date.trim() ? date : formatExtractionDate(date);
  return `
${HORIZONTAL_RULE}
> Below Data was Extracted here From: ${srcNoteLink} on - *${formattedTimestamp}*.

${textWithFormatting}

${HORIZONTAL_RULE}

`;
}
function buildReplacementText(destNoteLink, formattedDate) {
  if (typeof destNoteLink !== "string" || !destNoteLink) {
    throw new Error("Cannot build replacement text: missing destination note link.");
  }
  if (typeof formattedDate !== "string" || !formattedDate) {
    throw new Error("Cannot build replacement text: missing formatted date.");
  }
  return `TO: ${destNoteLink} and Data was Extracted on *${formattedDate}*.`;
}
function extractHeadingSections(sections) {
  if (!Array.isArray(sections)) {
    return [];
  }
  const headingEntries = [];
  for (const section of sections) {
    if (section?.heading && typeof section.heading.text === "string") {
      headingEntries.push({
        section,
        ordinal: headingEntries.length
      });
    }
  }
  return headingEntries;
}
function buildHeaderSelectOptions(headingEntries) {
  if (!Array.isArray(headingEntries)) {
    return [];
  }
  const counts = /* @__PURE__ */ new Map();
  for (const { section } of headingEntries) {
    const level = section.heading.level || 1;
    const key = `${level}:${section.heading.text}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const seen = /* @__PURE__ */ new Map();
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
      value: String(ordinal)
    };
  });
}
function normalizeHeadingLineText(rawText) {
  return rawText.replace(/<!--[\s\S]*?-->/g, "").replace(/\s+#+\s*$/, "").trim();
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
        text: normalizeHeadingLineText(headingMatch[2])
      });
    }
  }
  return headings;
}
function stripInlineMarkdown(text) {
  return text.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[*_`~]/g, "").trim();
}
function findHeadingLineIndex(lines, targetHeading, headingOrdinal) {
  const headings = collectMarkdownHeadings(lines);
  const targetText = targetHeading.text.trim();
  const strippedTargetText = stripInlineMarkdown(targetText);
  const targetLevel = targetHeading.level;
  const ordinalMatch = headings[headingOrdinal];
  if (ordinalMatch && (!targetLevel || ordinalMatch.level === targetLevel) && (ordinalMatch.text === targetText || stripInlineMarkdown(ordinalMatch.text) === strippedTargetText)) {
    return ordinalMatch.lineIndex;
  }
  const exactMatch = headings.find(
    (heading) => (!targetLevel || heading.level === targetLevel) && (heading.text === targetText || stripInlineMarkdown(heading.text) === strippedTargetText)
  );
  if (exactMatch) {
    return exactMatch.lineIndex;
  }
  const textMatch = headings.find(
    (heading) => heading.text === targetText || stripInlineMarkdown(heading.text) === strippedTargetText
  );
  if (textMatch) {
    return textMatch.lineIndex;
  }
  throw new Error(`Could not locate header "${targetText}" in destination note.`);
}
function insertContentUnderHeader(markdown, targetHeading, headingOrdinal, contentToInsert) {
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

// anp-05-extract-to-note/lib/extractToNote.js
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
  const formattedDate = formatExtractionDate(/* @__PURE__ */ new Date());
  const sourceNoteLink = buildNoteLink(sourceNote);
  const extractedContent = buildExtractedContent(sourceNoteLink, selectedText, formattedDate);
  const destinationNoteLink = buildNoteLink(destinationNote);
  const replacementText = buildReplacementText(destinationNoteLink, formattedDate);
  return { extractedContent, replacementText };
}
async function handleExtractToNote(app, text) {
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
async function handleExtractToNoteUnderHeader(app, text) {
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
      const noteLabel = typeof destinationNote.name === "string" && destinationNote.name.trim() ? destinationNote.name : UNTITLED_NOTE_NAME;
      await alertUser(app, `No headers found in "${noteLabel}".`);
      return null;
    }
    const headerOptions = buildHeaderSelectOptions(headingEntries);
    const selectedOrdinal = await promptHeaderSelection(
      app,
      destinationNote.name,
      headerOptions
    );
    if (selectedOrdinal === null || selectedOrdinal === void 0) {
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

// anp-05-extract-to-note/extract-to-note.js
var plugin = {
  replaceText: {
    Note: handleExtractToNote,
    Header: handleExtractToNoteUnderHeader
  }
};
var extract_to_note_default = plugin;


return extract_to_note_default;
})()