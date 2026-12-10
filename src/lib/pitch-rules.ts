// Rules for who may submit a pitch to an event and when feedback is open.

export type PitchSubmissionCheck =
  | { allowed: true }
  | { allowed: false; reason: "already_submitted" | "event_full" };

export function checkPitchSubmission(input: {
  /** Host-set limit of pitch submissions for the event. */
  maxPitches: number;
  /** Pitches already submitted to the event. */
  submittedCount: number;
  /** Whether this person already has a pitch in this event. */
  personAlreadySubmitted: boolean;
}): PitchSubmissionCheck {
  if (input.personAlreadySubmitted) return { allowed: false, reason: "already_submitted" };
  if (input.submittedCount >= input.maxPitches) return { allowed: false, reason: "event_full" };
  return { allowed: true };
}

export type PitchStatus = "submitted" | "approved" | "rejected" | "live" | "ended";

/** Audience feedback is accepted only while the pitch is live. */
export function feedbackIsOpen(status: PitchStatus): boolean {
  return status === "live";
}
