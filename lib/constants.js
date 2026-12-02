export const AMPLENOTE_NOTE_URL_BASE = "https://www.amplenote.com/notes/";
export const HORIZONTAL_RULE = "---";
export const DATE_FORMAT_LOCALE = "en-US";
export const UNTITLED_NOTE_NAME = "Untitled Note";

export const DATE_FORMAT_OPTIONS = {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
};

export const DESTINATION_PROMPT_TITLE = "Extract your selection to a New Note! Formatted!";
export const DESTINATION_PROMPT_OPTIONS = {
    inputs: [
        {
            label: "Select the note to transfer the selected Text!",
            placeholder: "Start typing the Note Name!",
            type: "note",
        },
    ],
};

export const HEADER_DESTINATION_PROMPT_TITLE = "Extract your selection under a Header!";
export const HEADER_DESTINATION_PROMPT_OPTIONS = {
    inputs: [
        {
            label: "Select the destination note",
            placeholder: "Start typing the Note Name!",
            type: "note",
        },
    ],
    primaryAction: {
        label: "Next",
    },
};

export const HEADER_SELECT_INPUT_LABEL = "Select the header to insert under";
