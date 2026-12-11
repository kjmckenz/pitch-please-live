import { containsOffensiveWord } from "./moderation";

/** The pitcher reads these at a glance from an iPad on stage, so they stay few and short. */
export const MAX_PROMPTS = 3;
export const MAX_PROMPT_WORDS = 8;

/** Prompts are rewritten once this many notes have changed, or after this long with any change. */
export const NOTES_FOR_REFRESH = 3;
export const REFRESH_AFTER_MS = 20_000;
/** One rewrite at a time per pitch; a rewrite that never finished stops counting after this long. */
export const REWRITE_LOCK_MS = 45_000;

export interface PromptState {
  /** Notes the pitcher is allowed to see right now. */
  visibleNotes: number;
  /** How many of those notes the current prompts were written from. */
  notesAtLastRewrite: number;
  lastRewriteAt: number | null;
  rewriteStartedAt: number | null;
  now: number;
}

export function promptRefreshDue(state: PromptState): boolean {
  if (state.rewriteStartedAt !== null && state.now - state.rewriteStartedAt < REWRITE_LOCK_MS) {
    return false;
  }
  if (state.visibleNotes === 0) return false;
  if (state.lastRewriteAt === null) return true;
  const changed = Math.abs(state.visibleNotes - state.notesAtLastRewrite);
  if (changed === 0) return false;
  return changed >= NOTES_FOR_REFRESH || state.now - state.lastRewriteAt >= REFRESH_AFTER_MS;
}

/** Keeps what the AI wrote within the on-stage limits, whatever it returned. */
export function cleanPrompts(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const prompts: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const words = item.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    const text = words.slice(0, MAX_PROMPT_WORDS).join(" ");
    if (containsOffensiveWord(text) || prompts.includes(text)) continue;
    prompts.push(text);
    if (prompts.length === MAX_PROMPTS) break;
  }
  return prompts;
}
