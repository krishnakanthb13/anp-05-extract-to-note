export const AMPLENOTE_NOTE_URL_BASE = "https://www.amplenote.com/notes/";
export const HORIZONTAL_RULE = "---";
export const DATE_FORMAT_LOCALE = "en-US";

export const DATE_FORMAT_OPTIONS = {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZoneName: "short",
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
