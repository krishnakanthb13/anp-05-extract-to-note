import { handleExtractToNote } from "./lib/extractToNote.js";

const plugin = {
    replaceText: handleExtractToNote,
};

export default plugin;
