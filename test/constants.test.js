import {
    AMPLENOTE_NOTE_URL_BASE,
    HORIZONTAL_RULE,
    DATE_FORMAT_LOCALE,
    DATE_FORMAT_OPTIONS,
    UNTITLED_NOTE_NAME,
    DESTINATION_PROMPT_TITLE,
    DESTINATION_PROMPT_OPTIONS,
    HEADER_DESTINATION_PROMPT_TITLE,
    HEADER_DESTINATION_PROMPT_OPTIONS,
    HEADER_SELECT_INPUT_LABEL,
} from "../lib/constants.js";

describe("constants — Happy Path", () => {
    it("exports Amplenote note URL base, untitled fallback, and markdown divider", () => {
        expect(AMPLENOTE_NOTE_URL_BASE).toBe("https://www.amplenote.com/notes/");
        expect(HORIZONTAL_RULE).toBe("---");
        expect(UNTITLED_NOTE_NAME).toBe("Untitled Note");
    });

    it("exports clean date formatting locale and options without timezone suffix", () => {
        expect(DATE_FORMAT_LOCALE).toBe("en-US");
        expect(DATE_FORMAT_OPTIONS).toEqual({
            weekday: "short",
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: false,
        });
    });

    it("exports destination prompt title and note input schema", () => {
        expect(DESTINATION_PROMPT_TITLE).toBe(
            "Extract your selection to a New Note! Formatted!"
        );
        expect(DESTINATION_PROMPT_OPTIONS).toEqual({
            inputs: [
                {
                    label: "Select the note to transfer the selected Text!",
                    placeholder: "Start typing the Note Name!",
                    type: "note",
                },
            ],
        });
    });

    it("exports header-targeted note prompt with Next primary action and header input label", () => {
        expect(HEADER_DESTINATION_PROMPT_TITLE).toBe(
            "Extract your selection under a Header!"
        );
        expect(HEADER_DESTINATION_PROMPT_OPTIONS).toEqual({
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
        });
        expect(HEADER_SELECT_INPUT_LABEL).toBe("Select the header to insert under");
    });
});
