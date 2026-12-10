import { describe, expect, it } from "vitest";

import {
  containsOffensiveWord,
  isNegativeSentiment,
  MAX_OFFENSIVE_PROMPTS,
  reviewFeedback,
} from "@/lib/moderation";

describe("offensive word filter", () => {
  it("catches offensive words, including disguised spellings", () => {
    for (const text of ["this is shit", "F*ck this", "what a b!tch", "fuuuck", "total a$$hole"]) {
      expect(containsOffensiveWord(text), text).toBe(true);
    }
  });

  it("leaves ordinary words alone", () => {
    for (const text of [
      "As a class, we need to assess the pricing",
      "I learned about the market size",
      "Top 3 things: clarity, focus, demo!",
    ]) {
      expect(containsOffensiveWord(text), text).toBe(false);
    }
  });
});

describe("negative sentiment flag", () => {
  it("flags the host's example put-downs", () => {
    for (const text of [
      "Why do you even think this is a good idea?",
      "This is such a waste of time.",
      "You should be ashamed of yourself.",
    ]) {
      expect(isNegativeSentiment(text), text).toBe(true);
    }
  });

  it("does not flag constructive feedback", () => {
    for (const text of [
      "I want more information about pricing",
      "The revenue model could be clearer",
      "I learned how the product saves time",
    ]) {
      expect(isNegativeSentiment(text), text).toBe(false);
    }
  });
});

describe("reviewFeedback", () => {
  it("prompts to reword on the first two offensive attempts and blocks on the third", () => {
    expect(MAX_OFFENSIVE_PROMPTS).toBe(3);
    const first = reviewFeedback(["this is shit"], 0);
    expect(first).toEqual({ outcome: "needs_edit", prompts: 1 });
    const second = reviewFeedback(["still shit"], first.prompts);
    expect(second).toEqual({ outcome: "needs_edit", prompts: 2 });
    const third = reviewFeedback(["shit again"], second.prompts);
    expect(third).toEqual({ outcome: "blocked", prompts: 3 });
  });

  it("keeps a blocked person blocked for that pitch even with clean feedback", () => {
    expect(reviewFeedback(["Great demo"], 3).outcome).toBe("blocked");
  });

  it("lets the person submit again once the next pitch is live (prompts back at 0)", () => {
    expect(reviewFeedback(["Great demo"], 0).outcome).toBe("accepted");
  });

  it("sends negative feedback to the moderation queue without using a prompt", () => {
    expect(reviewFeedback(["This is such a waste of time."], 1)).toEqual({
      outcome: "flagged",
      prompts: 1,
    });
  });

  it("accepts clean feedback and rejects an empty form", () => {
    expect(reviewFeedback(["I learned a lot", ""], 0).outcome).toBe("accepted");
    expect(reviewFeedback(["  ", ""], 0).outcome).toBe("empty");
  });
});
