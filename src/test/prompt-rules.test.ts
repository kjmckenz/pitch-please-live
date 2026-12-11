import { describe, expect, it } from "vitest";

import { cleanPrompts, promptRefreshDue } from "@/lib/prompt-rules";

const NOW = 1_000_000;
const base = {
  visibleNotes: 5,
  notesAtLastRewrite: 5,
  lastRewriteAt: NOW - 5_000,
  rewriteStartedAt: null,
  now: NOW,
};

describe("when the pitcher's prompts are rewritten", () => {
  it("waits while there are no notes", () => {
    expect(promptRefreshDue({ ...base, visibleNotes: 0, lastRewriteAt: null })).toBe(false);
  });

  it("writes the first prompts as soon as a note arrives", () => {
    expect(
      promptRefreshDue({ ...base, visibleNotes: 1, notesAtLastRewrite: 0, lastRewriteAt: null }),
    ).toBe(true);
  });

  it("does nothing when no notes have changed", () => {
    expect(promptRefreshDue({ ...base, lastRewriteAt: NOW - 120_000 })).toBe(false);
  });

  it("rewrites once 3 new notes have arrived", () => {
    expect(promptRefreshDue({ ...base, visibleNotes: 7 })).toBe(false);
    expect(promptRefreshDue({ ...base, visibleNotes: 8 })).toBe(true);
  });

  it("rewrites after 20 seconds when fewer than 3 notes arrived", () => {
    expect(promptRefreshDue({ ...base, visibleNotes: 6, lastRewriteAt: NOW - 19_000 })).toBe(false);
    expect(promptRefreshDue({ ...base, visibleNotes: 6, lastRewriteAt: NOW - 20_000 })).toBe(true);
  });

  it("rewrites after a note is hidden by the host", () => {
    expect(promptRefreshDue({ ...base, visibleNotes: 4, lastRewriteAt: NOW - 30_000 })).toBe(true);
  });

  it("never starts a second rewrite while one is running", () => {
    expect(promptRefreshDue({ ...base, visibleNotes: 9, rewriteStartedAt: NOW - 10_000 })).toBe(
      false,
    );
    expect(promptRefreshDue({ ...base, visibleNotes: 9, rewriteStartedAt: NOW - 60_000 })).toBe(
      true,
    );
  });
});

describe("what reaches the pitcher's screen", () => {
  it("shows at most 3 prompts of at most 8 words", () => {
    const prompts = cleanPrompts([
      "Say who pays",
      "  Explain   pricing  ",
      "one two three four five six seven eight nine ten",
      "A fourth prompt",
    ]);
    expect(prompts).toEqual([
      "Say who pays",
      "Explain pricing",
      "one two three four five six seven eight",
    ]);
  });

  it("drops empty, repeated, offensive and non-text items", () => {
    expect(cleanPrompts(["", "Show the demo", "Show the demo", 4, "This is shit"])).toEqual([
      "Show the demo",
    ]);
    expect(cleanPrompts("Show the demo")).toEqual([]);
  });
});
