import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import {
  getLiveState,
  getPitcherScreen,
  getPublicEvent,
  listPublicEvents,
  refreshPitcherPrompts,
  registerAudience,
  registerPitcher,
  submitFeedback,
} from "./public.server";
import {
  audienceSchema,
  feedbackSchema,
  liveStateSchema,
  pitcherRegistrationSchema,
} from "./schemas";

// Public by design: no sign-in. Each returns only what an event visitor may see.

export const fetchEvents = createServerFn({ method: "GET" }).handler(async () =>
  listPublicEvents(),
);

export const fetchEvent = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ slug: z.string().min(1).max(120) }).parse(d))
  .handler(async ({ data }) => getPublicEvent(data.slug));

export const submitPitcherRegistration = createServerFn({ method: "POST" })
  .inputValidator((d) => pitcherRegistrationSchema.parse(d))
  .handler(async ({ data }) => registerPitcher(data));

export const submitAudienceRegistration = createServerFn({ method: "POST" })
  .inputValidator((d) => audienceSchema.parse(d))
  .handler(async ({ data }) => registerAudience(data.slug, data.deviceKey));

export const fetchLiveState = createServerFn({ method: "GET" })
  .inputValidator((d) => liveStateSchema.parse(d))
  .handler(async ({ data }) => getLiveState(data.slug, data.deviceKey));

export const sendFeedback = createServerFn({ method: "POST" })
  .inputValidator((d) => feedbackSchema.parse(d))
  .handler(async ({ data }) => submitFeedback(data));

export const fetchPitcherScreen = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ token: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => getPitcherScreen(data.token));

// Public like the screen itself: the private link is the key, and the server decides whether a
// rewrite is due, so calling this more often changes nothing.
export const refreshPrompts = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => refreshPitcherPrompts(data.token));
