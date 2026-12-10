import { z } from "zod";

import { MAX_ANSWER_LENGTH } from "./moderation";

export const STAGES = ["idea", "prototype", "launched", "revenue"] as const;
export type Stage = (typeof STAGES)[number];
export const STAGE_LABELS: Record<Stage, string> = {
  idea: "Idea",
  prototype: "Prototype",
  launched: "Launched",
  revenue: "Making revenue",
};

const slug = z.string().trim().min(1).max(120);
const deviceKey = z
  .string()
  .min(8)
  .max(64)
  .regex(/^[a-zA-Z0-9-]+$/);
const optionalLink = z
  .string()
  .trim()
  .max(300)
  .refine((value) => value === "" || /^https?:\/\/\S+$/.test(value), {
    message: "Start the link with https://",
  });

export const pitcherRegistrationSchema = z.object({
  slug,
  name: z.string().trim().min(1, "Enter your name").max(100),
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(255),
  title: z.string().trim().min(1, "Give your pitch a title").max(120),
  summary: z.string().trim().min(1, "Add a one-line summary").max(200),
  problem: z.string().trim().min(1, "Describe the problem").max(600),
  solution: z.string().trim().min(1, "Describe your solution").max(600),
  stage: z.enum(STAGES),
  feedbackWanted: z.string().trim().max(300),
  link: optionalLink,
});
export type PitcherRegistration = z.infer<typeof pitcherRegistrationSchema>;

export const audienceSchema = z.object({ slug, deviceKey });
export const liveStateSchema = z.object({ slug, deviceKey: deviceKey.optional() });
export const feedbackSchema = z.object({
  slug,
  pitchId: z.string().uuid(),
  deviceKey,
  answers: z.array(z.string().max(MAX_ANSWER_LENGTH)).max(6),
});

export const eventFormSchema = z.object({
  title: z.string().trim().min(1, "Enter a title").max(200),
  description: z.string().trim().max(2000),
  startsAt: z.string().datetime({ offset: true }),
  endsAt: z.string().datetime({ offset: true }).nullable(),
  location: z.string().trim().max(300),
  lumaUrl: optionalLink,
  maxPitches: z.number().int().min(1).max(100),
  registrationOpen: z.boolean(),
});
export type EventForm = z.infer<typeof eventFormSchema>;

export const staffInviteSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  role: z.enum(["host", "moderator"]),
});
