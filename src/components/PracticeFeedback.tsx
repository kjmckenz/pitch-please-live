import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  MAX_ANSWER_LENGTH,
  MAX_OFFENSIVE_PROMPTS,
  reviewFeedback,
  type FeedbackOutcome,
} from "@/lib/moderation";
import { questionsForPitch } from "@/lib/questions";

const MESSAGES: Record<Exclude<FeedbackOutcome, "needs_edit">, string> = {
  empty: "Answer at least one question before sending.",
  blocked: "Feedback is paused for you until the next pitch goes live.",
  flagged: "Sent. A moderator will review this note before the pitcher sees it.",
  accepted: "Sent. The pitcher can see your note now.",
};

/** The audience form with the real rules, for trying out. Nothing is saved. */
export function PracticeFeedback() {
  const [pitchIndex, setPitchIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [prompts, setPrompts] = useState(0);
  const [outcome, setOutcome] = useState<FeedbackOutcome | null>(null);

  const questions = questionsForPitch(pitchIndex);
  const blocked = prompts >= MAX_OFFENSIVE_PROMPTS;

  function submit(event: FormEvent) {
    event.preventDefault();
    const review = reviewFeedback(
      questions.map((question) => answers[question] ?? ""),
      prompts,
    );
    setPrompts(review.prompts);
    setOutcome(review.outcome);
    if (review.outcome === "accepted" || review.outcome === "flagged") setAnswers({});
  }

  function nextPitch() {
    setPitchIndex((index) => index + 1);
    setAnswers({});
    setPrompts(0);
    setOutcome(null);
  }

  const message =
    outcome === null
      ? null
      : outcome === "needs_edit"
        ? `Please reword your feedback without offensive language (warning ${prompts} of ${MAX_OFFENSIVE_PROMPTS}).`
        : MESSAGES[outcome];
  const tone =
    outcome === "accepted"
      ? "text-success"
      : outcome === "flagged"
        ? "text-primary"
        : "text-destructive";

  return (
    <div className="rounded-3xl border border-border bg-card p-5 shadow-2xl sm:p-7">
      <div className="flex items-center justify-between gap-3">
        <p className="inline-flex items-center gap-2 text-sm font-semibold text-live">
          <span className="size-2.5 rounded-full bg-live" aria-hidden="true" />
          Live now: Pitch {pitchIndex + 1}
        </p>
        <p className="text-xs text-muted-foreground">Anonymous</p>
      </div>

      <form onSubmit={submit} className="mt-5 space-y-4">
        {questions.map((question, index) => {
          const id = `practice-answer-${index}`;
          return (
            <div key={question} className="space-y-1.5">
              <Label htmlFor={id} className="text-base font-medium">
                {question}
              </Label>
              <Textarea
                id={id}
                rows={2}
                maxLength={MAX_ANSWER_LENGTH}
                disabled={blocked}
                placeholder="A sentence is plenty"
                value={answers[question] ?? ""}
                onChange={(event) =>
                  setAnswers((current) => ({ ...current, [question]: event.target.value }))
                }
                className="resize-none"
              />
            </div>
          );
        })}

        <p role="status" aria-live="polite" className={`min-h-5 text-sm font-medium ${tone}`}>
          {message}
        </p>

        <div className="flex flex-wrap gap-3">
          <Button type="submit" size="lg" disabled={blocked}>
            Send feedback
          </Button>
          <Button type="button" size="lg" variant="secondary" onClick={nextPitch}>
            Next pitch goes live
          </Button>
        </div>
      </form>
    </div>
  );
}
