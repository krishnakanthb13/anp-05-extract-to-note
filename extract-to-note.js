import { handleExtractToNote, handleExtractToNoteUnderHeader } from "./lib/extractToNote.js";

const plugin = {
    replaceText: {
        Note: handleExtractToNote,
        Header: handleExtractToNoteUnderHeader,
    },
};

export default plugin;
