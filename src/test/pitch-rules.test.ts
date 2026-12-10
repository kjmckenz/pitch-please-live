import { describe, expect, it } from "vitest";

import { checkPitchSubmission, feedbackIsOpen } from "@/lib/pitch-rules";
import { QUESTION_BANK, questionsForPitch } from "@/lib/questions";

describe("pitch submission rules", () => {
  it("allows one pitch per person per event", () => {
    expect(
      checkPitchSubmission({ maxPitches: 8, submittedCount: 2, personAlreadySubmitted: true }),
    ).toEqual({ allowed: false, reason: "already_submitted" });
  });

  it("stops submissions at the host's maximum", () => {
    expect(
      checkPitchSubmission({ maxPitches: 8, submittedCount: 8, personAlreadySubmitted: false }),
    ).toEqual({ allowed: false, reason: "event_full" });
    expect(
      checkPitchSubmission({ maxPitches: 8, submittedCount: 7, personAlreadySubmitted: false }),
    ).toEqual({ allowed: true });
  });

  it("opens feedback only while the pitch is live", () => {
    expect(feedbackIsOpen("live")).toBe(true);
    for (const status of ["submitted", "approved", "rejected", "ended"] as const) {
      expect(feedbackIsOpen(status)).toBe(false);
    }
  });
});

describe("question rotation", () => {
  it("gives each pitch three questions and rotates them between pitches", () => {
    const first = questionsForPitch(0);
    const second = questionsForPitch(1);
    expect(first).toEqual(QUESTION_BANK.slice(0, 3));
    expect(second).toHaveLength(3);
    expect(second.some((question) => first.includes(question))).toBe(false);
  });
});
