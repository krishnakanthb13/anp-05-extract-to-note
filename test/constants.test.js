import {
    AMPLENOTE_NOTE_URL_BASE,
    HORIZONTAL_RULE,
    DATE_FORMAT_LOCALE,
    DATE_FORMAT_OPTIONS,
    DESTINATION_PROMPT_TITLE,
    DESTINATION_PROMPT_OPTIONS,
} from "../lib/constants.js";

describe("constants — Happy Path", () => {
    it("exports Amplenote note URL base and markdown divider", () => {
        expect(AMPLENOTE_NOTE_URL_BASE).toBe("https://www.amplenote.com/notes/");
        expect(HORIZONTAL_RULE).toBe("---");
    });

    it("exports expected date formatting locale and options", () => {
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
            timeZoneName: "short",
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
});
