(() => {
// anp-05-extract-to-note/lib/constants.js
var AMPLENOTE_NOTE_URL_BASE = "https://www.amplenote.com/notes/";
var HORIZONTAL_RULE = "---";
var DATE_FORMAT_LOCALE = "en-US";
var DATE_FORMAT_OPTIONS = {
  weekday: "short",
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
  timeZoneName: "short"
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

// anp-05-extract-to-note/lib/amplenoteApi.js
function getSelectionText(app) {
  return app?.context?.selectionContent?.toLocaleString() ?? "";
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
async function promptDestinationNote(app) {
  try {
    return await app.prompt(DESTINATION_PROMPT_TITLE, DESTINATION_PROMPT_OPTIONS);
  } catch (error) {
    console.error("Failed to prompt for destination note:", error);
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
  const noteTitle = typeof note.name === "string" ? note.name : "";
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
function buildReplacementText(destNoteLink, formattedDate) {
  if (typeof destNoteLink !== "string" || !destNoteLink) {
    throw new Error("Cannot build replacement text: missing destination note link.");
  }
  if (typeof formattedDate !== "string" || !formattedDate) {
    throw new Error("Cannot build replacement text: missing formatted date.");
  }
  return `TO: ${destNoteLink} and Data was Extracted on *${formattedDate}*.`;
}

// anp-05-extract-to-note/lib/extractToNote.js
async function handleExtractToNote(app) {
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
    const extractedAt = /* @__PURE__ */ new Date();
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

// anp-05-extract-to-note/extract-to-note.js
var plugin = {
  replaceText: handleExtractToNote
};
var extract_to_note_default = plugin;


return extract_to_note_default;
})()