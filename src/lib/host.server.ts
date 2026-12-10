import type { SupabaseClient } from "@supabase/supabase-js";

import { supabaseAdmin as db } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";

import { check, parseAnswers } from "./db.server";
import type { PitchStatus } from "./pitch-rules";
import type { EventForm } from "./schemas";

export type StaffRole = "host" | "moderator";
type UserClient = SupabaseClient<Database>;

/** Roles of the signed-in caller, read with their own access (never with the admin client). */
export async function rolesOf(userClient: UserClient): Promise<StaffRole[]> {
  const { data, error } = await userClient.from("user_roles").select("role");
  check(error);
  return (data ?? []).map((row) => row.role);
}

export async function requireStaff(userClient: UserClient): Promise<StaffRole[]> {
  const roles = await rolesOf(userClient);
  if (roles.length === 0) throw new Error("This account is not a host or moderator.");
  return roles;
}

export async function requireHost(userClient: UserClient): Promise<void> {
  const roles = await rolesOf(userClient);
  if (!roles.includes("host")) throw new Error("Only the host can do this.");
}

/** Gives the caller the roles their confirmed email was invited to, then returns their roles. */
export async function claimInvitedRoles(userClient: UserClient, userId: string) {
  const { data: userData, error } = await userClient.auth.getUser();
  if (error || !userData.user || userData.user.id !== userId) throw new Error("Unauthorized");
  const email = userData.user.email?.toLowerCase() ?? "";
  if (email && userData.user.email_confirmed_at) {
    const { data: invites, error: inviteError } = await db
      .from("staff_invites")
      .select("role")
      .eq("email", email);
    check(inviteError);
    if (invites && invites.length > 0) {
      const { error: grantError } = await db.from("user_roles").upsert(
        invites.map((invite) => ({ user_id: userId, role: invite.role })),
        { onConflict: "user_id,role", ignoreDuplicates: true },
      );
      check(grantError);
    }
  }
  return { email, roles: await rolesOf(userClient) };
}

function slugify(title: string, suffix: string): string {
  const base = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return `${base || "event"}-${suffix}`;
}

function eventRow(input: EventForm) {
  return {
    title: input.title,
    description: input.description,
    starts_at: input.startsAt,
    ends_at: input.endsAt,
    location: input.location,
    luma_url: input.lumaUrl === "" ? null : input.lumaUrl,
    max_pitches: input.maxPitches,
    registration_open: input.registrationOpen,
  };
}

export async function listEventsForStaff() {
  const { data, error } = await db
    .from("events")
    .select("id, slug, title, starts_at, ends_at, location, max_pitches, registration_open")
    .order("starts_at", { ascending: true });
  check(error);
  return (data ?? []).map((event) => ({
    id: event.id,
    slug: event.slug,
    title: event.title,
    startsAt: event.starts_at,
    endsAt: event.ends_at,
    location: event.location,
    maxPitches: event.max_pitches,
    registrationOpen: event.registration_open,
  }));
}

export async function createEvent(input: EventForm, userId: string) {
  const suffix = crypto.randomUUID().slice(0, 6);
  const { data, error } = await db
    .from("events")
    .insert({ ...eventRow(input), slug: slugify(input.title, suffix), created_by: userId })
    .select("id")
    .single();
  check(error);
  return { id: data?.id ?? "" };
}

export async function updateEvent(eventId: string, input: EventForm) {
  const { error } = await db.from("events").update(eventRow(input)).eq("id", eventId);
  check(error);
  return { ok: true };
}

export async function loadPanel(eventId: string, isHost: boolean) {
  const { data: event, error } = await db
    .from("events")
    .select(
      "id, slug, title, description, starts_at, ends_at, location, luma_url, max_pitches, registration_open",
    )
    .eq("id", eventId)
    .maybeSingle();
  check(error);
  if (!event) return null;

  const [pitchesResult, feedbackResult, audienceResult] = await Promise.all([
    db
      .from("pitches")
      .select(
        "id, title, summary, problem, solution, stage, feedback_wanted, link, status, running_order, created_at, registrations(name, email, access_token)",
      )
      .eq("event_id", eventId)
      .order("running_order", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: true }),
    db
      .from("feedback")
      .select("id, pitch_id, status, was_flagged, created_at, answers")
      .eq("event_id", eventId)
      .order("created_at", { ascending: false })
      .limit(1000),
    db
      .from("registrations")
      .select("id", { count: "exact", head: true })
      .eq("event_id", eventId)
      .eq("role", "audience"),
  ]);
  check(pitchesResult.error);
  check(feedbackResult.error);
  check(audienceResult.error);

  return {
    isHost,
    event: {
      id: event.id,
      slug: event.slug,
      title: event.title,
      description: event.description,
      startsAt: event.starts_at,
      endsAt: event.ends_at,
      location: event.location,
      lumaUrl: event.luma_url ?? "",
      maxPitches: event.max_pitches,
      registrationOpen: event.registration_open,
    },
    audienceCount: audienceResult.count ?? 0,
    pitches: (pitchesResult.data ?? []).map((pitch) => ({
      id: pitch.id,
      title: pitch.title,
      summary: pitch.summary,
      problem: pitch.problem,
      solution: pitch.solution,
      stage: pitch.stage,
      feedbackWanted: pitch.feedback_wanted,
      link: pitch.link,
      status: pitch.status as PitchStatus,
      pitcherName: pitch.registrations?.name ?? "",
      pitcherEmail: isHost ? (pitch.registrations?.email ?? "") : "",
      // The private live-screen link is for the host to hand to the pitcher, not for moderators.
      pitcherToken: isHost ? (pitch.registrations?.access_token ?? null) : null,
    })),
    feedback: (feedbackResult.data ?? []).map((item) => ({
      id: item.id,
      pitchId: item.pitch_id,
      status: item.status as "visible" | "pending" | "hidden",
      wasFlagged: item.was_flagged,
      createdAt: item.created_at,
      answers: parseAnswers(item.answers),
    })),
  };
}

async function getPitch(pitchId: string) {
  const { data, error } = await db
    .from("pitches")
    .select("id, event_id, status, running_order")
    .eq("id", pitchId)
    .maybeSingle();
  check(error);
  if (!data) throw new Error("That pitch no longer exists.");
  return data;
}

export async function reviewPitch(pitchId: string, decision: "approve" | "reject") {
  const pitch = await getPitch(pitchId);
  if (pitch.status === "live" || pitch.status === "ended") {
    throw new Error("This pitch has already been on stage.");
  }
  if (decision === "reject") {
    const { error } = await db
      .from("pitches")
      .update({ status: "rejected", running_order: null })
      .eq("id", pitchId);
    check(error);
    return { ok: true };
  }
  const { data: last, error: lastError } = await db
    .from("pitches")
    .select("running_order")
    .eq("event_id", pitch.event_id)
    .not("running_order", "is", null)
    .order("running_order", { ascending: false })
    .limit(1);
  check(lastError);
  const next = (last?.[0]?.running_order ?? 0) + 1;
  const { error } = await db
    .from("pitches")
    .update({ status: "approved", running_order: pitch.running_order ?? next })
    .eq("id", pitchId);
  check(error);
  return { ok: true };
}

export async function movePitch(pitchId: string, direction: "up" | "down") {
  const pitch = await getPitch(pitchId);
  const { data, error } = await db
    .from("pitches")
    .select("id, running_order")
    .eq("event_id", pitch.event_id)
    .in("status", ["approved", "live", "ended"])
    .order("running_order", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: true });
  check(error);
  const order = (data ?? []).map((row) => row.id);
  const index = order.indexOf(pitchId);
  const target = direction === "up" ? index - 1 : index + 1;
  const other = order[target];
  if (index < 0 || other === undefined) return { ok: true };
  order[target] = pitchId;
  order[index] = other;
  // Renumber the whole list so positions stay 1, 2, 3 with no gaps or ties.
  for (const [position, id] of order.entries()) {
    const { error: updateError } = await db
      .from("pitches")
      .update({ running_order: position + 1 })
      .eq("id", id);
    check(updateError);
  }
  return { ok: true };
}

export async function goLive(pitchId: string) {
  const pitch = await getPitch(pitchId);
  // A finished pitch may go live again (a restart, or a sample pitch used for rehearsals).
  if (pitch.status !== "approved" && pitch.status !== "ended") {
    throw new Error("Only an approved pitch can go live.");
  }
  const now = new Date().toISOString();
  // One live pitch per event: end whichever is live before starting this one.
  const { error: endError } = await db
    .from("pitches")
    .update({ status: "ended", ended_at: now })
    .eq("event_id", pitch.event_id)
    .eq("status", "live");
  check(endError);
  const { error } = await db
    .from("pitches")
    .update({ status: "live", live_started_at: now, ended_at: null })
    .eq("id", pitchId)
    .in("status", ["approved", "ended"]);
  check(error);
  return { ok: true };
}

export async function endPitch(pitchId: string) {
  const { error } = await db
    .from("pitches")
    .update({ status: "ended", ended_at: new Date().toISOString() })
    .eq("id", pitchId)
    .eq("status", "live");
  check(error);
  return { ok: true };
}

export async function moderateFeedback(
  feedbackId: string,
  decision: "show" | "hide",
  userId: string,
) {
  const { error } = await db
    .from("feedback")
    .update({
      status: decision === "show" ? "visible" : "hidden",
      moderated_by: userId,
      moderated_at: new Date().toISOString(),
    })
    .eq("id", feedbackId);
  check(error);
  return { ok: true };
}

export async function listInvites() {
  const { data, error } = await db
    .from("staff_invites")
    .select("id, email, role")
    .order("created_at", { ascending: true });
  check(error);
  return data ?? [];
}

export async function addInvite(email: string, role: StaffRole) {
  const { error } = await db.from("staff_invites").insert({ email, role });
  if (error && error.code !== "23505") check(error);
  return { ok: true };
}

export async function removeInvite(inviteId: string, callerEmail: string) {
  const { data: invite, error } = await db
    .from("staff_invites")
    .select("id, email, role")
    .eq("id", inviteId)
    .maybeSingle();
  check(error);
  if (!invite) return { ok: true };
  if (invite.email === callerEmail && invite.role === "host") {
    throw new Error("You can't remove your own host access.");
  }
  const { error: deleteError } = await db.from("staff_invites").delete().eq("id", inviteId);
  check(deleteError);
  // Also take the role away from the account that already claimed this invite.
  const { data: users, error: usersError } = await db.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (usersError) {
    console.error("[staff] could not list users", usersError.message);
    return { ok: true };
  }
  const user = users.users.find((candidate) => candidate.email?.toLowerCase() === invite.email);
  if (user) {
    const { error: roleError } = await db
      .from("user_roles")
      .delete()
      .eq("user_id", user.id)
      .eq("role", invite.role);
    check(roleError);
  }
  return { ok: true };
}
