import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import {
  addInvite,
  claimInvitedRoles,
  createEvent,
  endPitch,
  goLive,
  listEventsForStaff,
  listInvites,
  loadPanel,
  moderateFeedback,
  movePitch,
  removeInvite,
  requireHost,
  requireStaff,
  reviewPitch,
  updateEvent,
} from "./host.server";
import { eventFormSchema, staffInviteSchema } from "./schemas";

// Every function here verifies the caller's sign-in (middleware) and their role (first line
// of the handler) before touching data.

const id = z.string().uuid();

export const getStaffSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => claimInvitedRoles(context.supabase, context.userId));

export const getStaffEvents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireStaff(context.supabase);
    return listEventsForStaff();
  });

export const createHostEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => eventFormSchema.parse(d))
  .handler(async ({ data, context }) => {
    await requireHost(context.supabase);
    return createEvent(data, context.userId);
  });

export const updateHostEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ eventId: id, event: eventFormSchema }).parse(d))
  .handler(async ({ data, context }) => {
    await requireHost(context.supabase);
    return updateEvent(data.eventId, data.event);
  });

export const getEventPanel = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ eventId: id }).parse(d))
  .handler(async ({ data, context }) => {
    const roles = await requireStaff(context.supabase);
    return loadPanel(data.eventId, roles.includes("host"));
  });

export const reviewHostPitch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ pitchId: id, decision: z.enum(["approve", "reject"]) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireHost(context.supabase);
    return reviewPitch(data.pitchId, data.decision);
  });

export const moveHostPitch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ pitchId: id, direction: z.enum(["up", "down"]) }).parse(d))
  .handler(async ({ data, context }) => {
    await requireHost(context.supabase);
    return movePitch(data.pitchId, data.direction);
  });

export const startPitch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ pitchId: id }).parse(d))
  .handler(async ({ data, context }) => {
    await requireHost(context.supabase);
    return goLive(data.pitchId);
  });

export const stopPitch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ pitchId: id }).parse(d))
  .handler(async ({ data, context }) => {
    await requireHost(context.supabase);
    return endPitch(data.pitchId);
  });

export const moderateStaffFeedback = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ feedbackId: id, decision: z.enum(["show", "hide"]) }).parse(d))
  .handler(async ({ data, context }) => {
    await requireStaff(context.supabase);
    return moderateFeedback(data.feedbackId, data.decision, context.userId);
  });

export const getStaffInvites = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireHost(context.supabase);
    return listInvites();
  });

export const inviteStaff = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => staffInviteSchema.parse(d))
  .handler(async ({ data, context }) => {
    await requireHost(context.supabase);
    return addInvite(data.email, data.role);
  });

export const removeStaff = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ inviteId: id }).parse(d))
  .handler(async ({ data, context }) => {
    await requireHost(context.supabase);
    const email = typeof context.claims["email"] === "string" ? context.claims["email"] : "";
    return removeInvite(data.inviteId, email.toLowerCase());
  });
