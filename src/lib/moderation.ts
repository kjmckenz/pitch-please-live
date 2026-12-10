// Feedback moderation rules, shared by the audience form and (later) the server check.
// Pure functions only: no I/O, so the same rules run in the browser and on the server.

export const MAX_OFFENSIVE_PROMPTS = 3;
export const MAX_ANSWER_LENGTH = 140;

const OFFENSIVE_WORDS = [
  "fuck",
  "motherfuck",
  "shit",
  "bullshit",
  "bitch",
  "ass",
  "asshole",
  "bastard",
  "dick",
  "cock",
  "prick",
  "cunt",
  "twat",
  "wank",
  "slut",
  "whore",
  "piss",
  "douche",
  "retard",
  "fag",
  "faggot",
  "nigger",
  "nigga",
];

const SUFFIX = "(?:s|es|ed|er|ers|ing|in|y|head|face|hole|holes)?";

// "fuuuck" and "shiiit" still match: every letter may repeat. "ass" keeps its double s
// so the ordinary word "as" never matches.
function stretchy(word: string): string {
  if (word === "ass") return "a+s{2,}";
  return word
    .replace(/(.)\1+/g, "$1")
    .split("")
    .map((ch) => `${ch}+`)
    .join("");
}

const OFFENSIVE_PATTERNS = OFFENSIVE_WORDS.map(
  (word) => new RegExp(`^${stretchy(word)}${SUFFIX}$`),
);

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/@/g, "a")
    .replace(/\$/g, "s")
    .replace(/0/g, "o")
    .replace(/1/g, "i")
    .replace(/3/g, "e")
    .replace(/4/g, "a")
    .replace(/5/g, "s")
    .replace(/7/g, "t")
    .replace(/!(?=[a-z])/g, "i");
}

function tokenIsOffensive(token: string): boolean {
  if (token.includes("*")) {
    // "f*ck": a star stands for any one letter.
    const masked = new RegExp(`^${token.replace(/\*/g, "[a-z]")}${SUFFIX}$`);
    return OFFENSIVE_WORDS.some((word) => masked.test(word));
  }
  return OFFENSIVE_PATTERNS.some((pattern) => pattern.test(token));
}

export function containsOffensiveWord(text: string): boolean {
  return normalize(text)
    .split(/[^a-z*]+/)
    .filter((token) => /[a-z]/.test(token))
    .some(tokenIsOffensive);
}

const NEGATIVE_PATTERNS: RegExp[] = [
  /waste of (my |our |your |everyone'?s |everybody'?s )?time/,
  /\bashamed\b/,
  /\bwhy (do|would|did) you even\b/,
  /\b(stupid|dumb|idiotic|ridiculous|pathetic|terrible|awful|horrible|useless|pointless|worthless|garbage|trash|rubbish|lame|embarrassing|cringe|idiots?|morons?|losers?|clueless|delusional|boring|worst)\b/,
  /\b(give up|quit now|don'?t quit your day job)\b/,
  /\bno ?(one|body) (cares|wants|needs|asked|will)\b/,
  /\bnever (going to |gonna )?work\b/,
  /\bwho (cares|asked)\b/,
  /\b(hate|hated|sucks?|sucked)\b/,
  /\bbad idea\b/,
  /\bmakes? no sense\b/,
  /\b(what|is|such) a joke\b/,
];

/** True when the wording reads as a put-down rather than feedback the pitcher can use. */
export function isNegativeSentiment(text: string): boolean {
  const lowered = text.toLowerCase().replace(/[’‘]/g, "'");
  return NEGATIVE_PATTERNS.some((pattern) => pattern.test(lowered));
}

export type FeedbackOutcome =
  /** Nothing was written. */
  | "empty"
  /** Offensive word found: ask the audience member to reword. */
  | "needs_edit"
  /** Third offensive attempt (or later): no more feedback for this pitch. */
  | "blocked"
  /** Negative tone: held in the moderation queue, hidden from the pitcher until approved. */
  | "flagged"
  /** Shown to the pitcher straight away. */
  | "accepted";

export interface FeedbackReview {
  outcome: FeedbackOutcome;
  /** Offensive-word prompts this person has had for the current pitch, after this attempt. */
  prompts: number;
}

/**
 * Decide what happens to one feedback submission.
 * `promptsSoFar` counts offensive-word prompts for the current live pitch only;
 * it starts again at 0 when the next pitch goes live.
 */
export function reviewFeedback(answers: readonly string[], promptsSoFar: number): FeedbackReview {
  if (promptsSoFar >= MAX_OFFENSIVE_PROMPTS) {
    return { outcome: "blocked", prompts: promptsSoFar };
  }
  const written = answers.map((answer) => answer.trim()).filter((answer) => answer.length > 0);
  if (written.length === 0) {
    return { outcome: "empty", prompts: promptsSoFar };
  }
  if (written.some(containsOffensiveWord)) {
    const prompts = promptsSoFar + 1;
    return { outcome: prompts >= MAX_OFFENSIVE_PROMPTS ? "blocked" : "needs_edit", prompts };
  }
  if (written.some(isNegativeSentiment)) {
    return { outcome: "flagged", prompts: promptsSoFar };
  }
  return { outcome: "accepted", prompts: promptsSoFar };
}
