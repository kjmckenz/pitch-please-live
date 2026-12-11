import { supabaseAdmin as db } from "@/integrations/supabase/client.server";

import { check, type Answer } from "./db.server";
import { countVisibleNotes, readInsight, rewritePrompts } from "./insights.server";
import { MAX_OFFENSIVE_PROMPTS, reviewFeedback, type FeedbackOutcome } from "./moderation";
import { checkPitchSubmission, feedbackIsOpen, type PitchStatus } from "./pitch-rules";
import { promptRefreshDue } from "./prompt-rules";
import { questionsForPitch } from "./questions";
import type { PitcherRegistration } from "./schemas";

const EVENT_COLUMNS =
  "id, slug, title, description, starts_at, ends_at, location, luma_url, max_pitches, registration_open";

async function countActivePitches(eventId: string): Promise<number> {
  const { count, error } = await db
    .from("pitches")
    .select("id", { count: "exact", head: true })
    .eq("event_id", eventId)
    .neq("status", "rejected");
  check(error);
  return count ?? 0;
}

export async function listPublicEvents() {
  const { data, error } = await db
    .from("events")
    .select("slug, title, starts_at, ends_at, location, registration_open")
    .order("starts_at", { ascending: true });
  check(error);
  return (data ?? []).map((event) => ({
    slug: event.slug,
    title: event.title,
    startsAt: event.starts_at,
    endsAt: event.ends_at,
    location: event.location,
    registrationOpen: event.registration_open,
  }));
}

export async function getPublicEvent(slug: string) {
  const { data: event, error } = await db
    .from("events")
    .select(EVENT_COLUMNS)
    .eq("slug", slug)
    .maybeSingle();
  check(error);
  if (!event) return null;
  const taken = await countActivePitches(event.id);
  return {
    slug: event.slug,
    title: event.title,
    description: event.description,
    startsAt: event.starts_at,
    endsAt: event.ends_at,
    location: event.location,
    lumaUrl: event.luma_url,
    registrationOpen: event.registration_open,
    pitchSpotsLeft: Math.max(0, event.max_pitches - taken),
  };
}

export type PitcherRegistrationResult =
  | { ok: true; token: string }
  | { ok: false; reason: "not_found" | "closed" | "already_submitted" | "event_full" };

export async function registerPitcher(
  input: PitcherRegistration,
): Promise<PitcherRegistrationResult> {
  const { data: event, error } = await db
    .from("events")
    .select("id, max_pitches, registration_open")
    .eq("slug", input.slug)
    .maybeSingle();
  check(error);
  if (!event) return { ok: false, reason: "not_found" };
  if (!event.registration_open) return { ok: false, reason: "closed" };

  const { data: existing, error: existingError } = await db
    .from("registrations")
    .select("id")
    .eq("event_id", event.id)
    .eq("role", "pitcher")
    .eq("email", input.email)
    .maybeSingle();
  check(existingError);

  const allowed = checkPitchSubmission({
    maxPitches: event.max_pitches,
    submittedCount: await countActivePitches(event.id),
    personAlreadySubmitted: existing !== null,
  });
  if (!allowed.allowed) return { ok: false, reason: allowed.reason };

  const { data: registration, error: registrationError } = await db
    .from("registrations")
    .insert({ event_id: event.id, role: "pitcher", name: input.name, email: input.email })
    .select("id, access_token")
    .single();
  if (registrationError?.code === "23505") return { ok: false, reason: "already_submitted" };
  check(registrationError);
  if (!registration) return { ok: false, reason: "not_found" };

  const { error: pitchError } = await db.from("pitches").insert({
    event_id: event.id,
    registration_id: registration.id,
    title: input.title,
    summary: input.summary,
    problem: input.problem,
    solution: input.solution,
    stage: input.stage,
    feedback_wanted: input.feedbackWanted,
    link: input.link === "" ? null : input.link,
  });
  if (pitchError) {
    // The database refused the pitch (the event filled up a moment ago): undo the registration.
    await db.from("registrations").delete().eq("id", registration.id);
    if (pitchError.message.includes("event_full")) return { ok: false, reason: "event_full" };
    check(pitchError);
  }
  return { ok: true, token: registration.access_token };
}

async function ensureAudience(eventId: string, deviceKey: string): Promise<void> {
  const { data, error } = await db
    .from("registrations")
    .select("id")
    .eq("event_id", eventId)
    .eq("role", "audience")
    .eq("device_key", deviceKey)
    .maybeSingle();
  check(error);
  if (data) return;
  const { error: insertError } = await db
    .from("registrations")
    .insert({ event_id: eventId, role: "audience", device_key: deviceKey });
  // A second tap from the same phone at the same moment is not an error.
  if (insertError && insertError.code !== "23505") check(insertError);
}

export async function registerAudience(slug: string, deviceKey: string) {
  const { data: event, error } = await db
    .from("events")
    .select("id, registration_open")
    .eq("slug", slug)
    .maybeSingle();
  check(error);
  if (!event) return { ok: false as const, reason: "not_found" as const };
  if (!event.registration_open) return { ok: false as const, reason: "closed" as const };
  await ensureAudience(event.id, deviceKey);
  return { ok: true as const };
}

/** Position of a pitch in the running order (0 for the first), used to rotate questions. */
async function runningIndex(eventId: string, pitchId: string): Promise<number> {
  const { data, error } = await db
    .from("pitches")
    .select("id")
    .eq("event_id", eventId)
    .in("status", ["approved", "live", "ended"])
    .order("running_order", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: true });
  check(error);
  const index = (data ?? []).findIndex((pitch) => pitch.id === pitchId);
  return index < 0 ? 0 : index;
}

export type LiveState =
  | { state: "not_found" }
  | { state: "waiting"; eventTitle: string }
  | { state: "closed"; eventTitle: string; lastPitchTitle: string }
  | {
      state: "live";
      eventTitle: string;
      pitch: { id: string; title: string; pitcherName: string };
      questions: string[];
      prompts: number;
      blocked: boolean;
    };

export async function getLiveState(slug: string, deviceKey?: string): Promise<LiveState> {
  const { data: event, error } = await db
    .from("events")
    .select("id, title")
    .eq("slug", slug)
    .maybeSingle();
  check(error);
  if (!event) return { state: "not_found" };

  const { data: live, error: liveError } = await db
    .from("pitches")
    .select("id, title, registrations(name)")
    .eq("event_id", event.id)
    .eq("status", "live")
    .maybeSingle();
  check(liveError);

  if (!live) {
    const { data: ended, error: endedError } = await db
      .from("pitches")
      .select("title")
      .eq("event_id", event.id)
      .eq("status", "ended")
      .order("ended_at", { ascending: false })
      .limit(1);
    check(endedError);
    const last = ended?.[0];
    return last
      ? { state: "closed", eventTitle: event.title, lastPitchTitle: last.title }
      : { state: "waiting", eventTitle: event.title };
  }

  let prompts = 0;
  if (deviceKey) {
    const { data: strike, error: strikeError } = await db
      .from("feedback_strikes")
      .select("prompts")
      .eq("pitch_id", live.id)
      .eq("audience_key", deviceKey)
      .maybeSingle();
    check(strikeError);
    prompts = strike?.prompts ?? 0;
  }

  return {
    state: "live",
    eventTitle: event.title,
    pitch: { id: live.id, title: live.title, pitcherName: live.registrations?.name ?? "" },
    questions: questionsForPitch(await runningIndex(event.id, live.id)),
    prompts,
    blocked: prompts >= MAX_OFFENSIVE_PROMPTS,
  };
}

export interface FeedbackResult {
  outcome: FeedbackOutcome | "closed";
  prompts: number;
}

export async function submitFeedback(input: {
  slug: string;
  pitchId: string;
  deviceKey: string;
  answers: string[];
}): Promise<FeedbackResult> {
  const { data: pitch, error } = await db
    .from("pitches")
    .select("id, event_id, status, events(slug)")
    .eq("id", input.pitchId)
    .maybeSingle();
  check(error);
  // Feedback is only taken while this pitch is live; the browser's view may be a few seconds old.
  if (!pitch || pitch.events?.slug !== input.slug || !feedbackIsOpen(pitch.status as PitchStatus)) {
    return { outcome: "closed", prompts: 0 };
  }

  const { data: strike, error: strikeError } = await db
    .from("feedback_strikes")
    .select("prompts")
    .eq("pitch_id", pitch.id)
    .eq("audience_key", input.deviceKey)
    .maybeSingle();
  check(strikeError);
  const promptsSoFar = strike?.prompts ?? 0;

  const questions = questionsForPitch(await runningIndex(pitch.event_id, pitch.id));
  const answers = questions.map((_, index) => (input.answers[index] ?? "").trim());
  const review = reviewFeedback(answers, promptsSoFar);

  if (review.prompts > promptsSoFar) {
    const { data: bumped, error: bumpError } = await db.rpc("bump_feedback_strike", {
      _pitch_id: pitch.id,
      _audience_key: input.deviceKey,
    });
    check(bumpError);
    const prompts = typeof bumped === "number" ? bumped : review.prompts;
    return {
      outcome: prompts >= MAX_OFFENSIVE_PROMPTS ? "blocked" : "needs_edit",
      prompts,
    };
  }

  if (review.outcome === "accepted" || review.outcome === "flagged") {
    const stored: Answer[] = [];
    questions.forEach((question, index) => {
      const answer = answers[index] ?? "";
      if (answer.length > 0) stored.push({ question, answer });
    });
    await ensureAudience(pitch.event_id, input.deviceKey);
    const flagged = review.outcome === "flagged";
    const { error: insertError } = await db.from("feedback").insert({
      event_id: pitch.event_id,
      pitch_id: pitch.id,
      audience_key: input.deviceKey,
      answers: stored.map((item) => ({ question: item.question, answer: item.answer })),
      status: flagged ? "pending" : "visible",
      was_flagged: flagged,
    });
    check(insertError);
  }
  return { outcome: review.outcome, prompts: review.prompts };
}

async function findPitcherPitch(token: string) {
  const { data: registration, error } = await db
    .from("registrations")
    .select("id, name, role, events(title)")
    .eq("access_token", token)
    .maybeSingle();
  check(error);
  if (!registration || registration.role !== "pitcher") return null;

  const { data: pitch, error: pitchError } = await db
    .from("pitches")
    .select("id, title, summary, problem, solution, feedback_wanted, status")
    .eq("registration_id", registration.id)
    .maybeSingle();
  check(pitchError);
  if (!pitch) return null;
  return { registration, pitch };
}

export async function getPitcherScreen(token: string) {
  const found = await findPitcherPitch(token);
  if (!found) return null;
  const { registration, pitch } = found;
  const status = pitch.status as PitchStatus;
  const base = {
    eventTitle: registration.events?.title ?? "",
    pitcherName: registration.name ?? "",
    pitch: { title: pitch.title, status },
  };
  // Prompts exist only while the pitch is live; they are built from notes cleared for the pitcher.
  if (status !== "live") return { ...base, noteCount: 0, prompts: [], refreshDue: false };

  const [noteCount, insight] = await Promise.all([
    countVisibleNotes(pitch.id),
    readInsight(pitch.id),
  ]);
  return {
    ...base,
    noteCount,
    prompts: noteCount === 0 ? [] : insight.prompts,
    refreshDue: promptRefreshDue({
      visibleNotes: noteCount,
      notesAtLastRewrite: insight.notesAtLastRewrite,
      lastRewriteAt: insight.lastRewriteAt,
      rewriteStartedAt: insight.rewriteStartedAt,
      now: Date.now(),
    }),
  };
}

/** Called by the pitcher's screen when its prompts are out of date; the rules are checked again here. */
export async function refreshPitcherPrompts(token: string) {
  const found = await findPitcherPitch(token);
  if (!found || found.pitch.status !== "live") return { refreshed: false };
  const { pitch } = found;
  const [noteCount, insight] = await Promise.all([
    countVisibleNotes(pitch.id),
    readInsight(pitch.id),
  ]);
  const due = promptRefreshDue({
    visibleNotes: noteCount,
    notesAtLastRewrite: insight.notesAtLastRewrite,
    lastRewriteAt: insight.lastRewriteAt,
    rewriteStartedAt: insight.rewriteStartedAt,
    now: Date.now(),
  });
  if (!due) return { refreshed: false };
  const refreshed = await rewritePrompts({
    id: pitch.id,
    title: pitch.title,
    summary: pitch.summary,
    problem: pitch.problem,
    solution: pitch.solution,
    feedbackWanted: pitch.feedback_wanted,
  });
  return { refreshed };
}
