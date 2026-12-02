/**
 * @file extract-to-note.js
 * @description Amplenote Plugin: Extract to Note (anp-05-extract-to-note).
 * Extracts highlighted Markdown content into the top of another note or beneath a
 * chosen header while leaving a dated bidirectional provenance link in both notes.
 */

import { handleExtractToNote, handleExtractToNoteUnderHeader } from "./lib/extractToNote.js";

const plugin = {
    replaceText: {
        Note: handleExtractToNote,
        Header: handleExtractToNoteUnderHeader,
    },
};

export default plugin;
