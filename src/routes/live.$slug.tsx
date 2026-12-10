import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getDeviceKey } from "@/lib/device";
import { MAX_ANSWER_LENGTH, MAX_OFFENSIVE_PROMPTS } from "@/lib/moderation";
import { fetchLiveState, sendFeedback } from "@/lib/public.functions";

export const Route = createFileRoute("/live/$slug")({
  head: () => ({
    meta: [
      { title: "Live feedback — Pitch Live" },
      {
        name: "description",
        content: "Send short, anonymous feedback to the pitch that is live right now.",
      },
      { property: "og:title", content: "Live feedback — Pitch Live" },
      {
        property: "og:description",
        content: "Send short, anonymous feedback to the pitch that is live right now.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: LivePage,
});

const REFRESH_MS = 4000;

function LivePage() {
  const { slug } = Route.useParams();
  const [deviceKey, setDeviceKey] = useState<string | null>(null);
  useEffect(() => setDeviceKey(getDeviceKey()), []);

  const loadState = useServerFn(fetchLiveState);
  const live = useQuery({
    queryKey: ["live", slug, deviceKey],
    queryFn: () => loadState({ data: { slug, deviceKey: deviceKey ?? "" } }),
    enabled: deviceKey !== null,
    refetchInterval: REFRESH_MS,
  });

  return (
    <div className="min-h-screen bg-background" style={{ backgroundImage: "var(--spotlight)" }}>
      <main className="mx-auto max-w-md px-5 py-8">
        {live.data === undefined ? (
          <p className="pt-20 text-center text-muted-foreground">
            {live.isError ? "Can’t connect right now. Retrying…" : "Connecting…"}
          </p>
        ) : live.data.state === "not_found" ? (
          <Notice title="Event not found" text="Scan the QR code on the screen again." />
        ) : live.data.state === "waiting" ? (
          <Notice
            eyebrow={live.data.eventTitle}
            title="Waiting for the first pitch"
            text="Keep this page open. The questions appear as soon as a pitch goes live."
          />
        ) : live.data.state === "closed" ? (
          <Notice
            eyebrow={live.data.lastPitchTitle}
            title="Pitch closed"
            text="Thanks for your feedback. Keep this page open: the next pitch appears here when it goes live."
          />
        ) : deviceKey !== null ? (
          <FeedbackForm
            key={live.data.pitch.id}
            slug={slug}
            deviceKey={deviceKey}
            pitch={live.data.pitch}
            questions={live.data.questions}
            blocked={live.data.blocked}
          />
        ) : null}
      </main>
    </div>
  );
}

function Notice({ eyebrow, title, text }: { eyebrow?: string; title: string; text: string }) {
  return (
    <div className="pt-16 text-center">
      {eyebrow && <p className="text-sm text-muted-foreground">{eyebrow}</p>}
      <h1 className="mt-2 text-4xl font-extrabold">{title}</h1>
      <p className="mt-4 text-muted-foreground">{text}</p>
    </div>
  );
}

function FeedbackForm(props: {
  slug: string;
  deviceKey: string;
  pitch: { id: string; title: string; pitcherName: string };
  questions: string[];
  blocked: boolean;
}) {
  const queryClient = useQueryClient();
  const send = useServerFn(sendFeedback);
  const [answers, setAnswers] = useState<string[]>(props.questions.map(() => ""));
  const mutation = useMutation({
    mutationFn: send,
    onSuccess: (result) => {
      if (result.outcome === "accepted" || result.outcome === "flagged") {
        setAnswers(props.questions.map(() => ""));
      }
      if (result.outcome === "blocked" || result.outcome === "closed") {
        void queryClient.invalidateQueries({ queryKey: ["live", props.slug] });
      }
    },
  });

  const outcome = mutation.data?.outcome ?? null;
  const blocked = props.blocked || outcome === "blocked";

  function submit(event: FormEvent) {
    event.preventDefault();
    mutation.mutate({
      data: { slug: props.slug, pitchId: props.pitch.id, deviceKey: props.deviceKey, answers },
    });
  }

  let message: string | null = null;
  let tone = "text-destructive";
  if (mutation.isError) message = "That didn’t send. Please try again.";
  else if (blocked) message = "Feedback is paused for you until the next pitch goes live.";
  else if (outcome === "needs_edit") {
    message = `Please reword your feedback without offensive language (warning ${mutation.data?.prompts ?? 1} of ${MAX_OFFENSIVE_PROMPTS}).`;
  } else if (outcome === "empty") message = "Answer at least one question before sending.";
  else if (outcome === "closed") message = "This pitch has just closed.";
  else if (outcome === "accepted" || outcome === "flagged") {
    message = "Sent, thank you. You can send more while this pitch is live.";
    tone = "text-success";
  }

  return (
    <div>
      <p className="inline-flex items-center gap-2 text-sm font-semibold text-live">
        <span className="size-2.5 animate-pulse rounded-full bg-live" aria-hidden="true" />
        Live now
      </p>
      <h1 className="mt-1 text-2xl font-extrabold leading-tight">{props.pitch.title}</h1>
      <p className="text-sm text-muted-foreground">
        {props.pitch.pitcherName} · your feedback is anonymous
      </p>

      <form onSubmit={submit} className="mt-5 space-y-4">
        {props.questions.map((question, index) => {
          const id = `answer-${index}`;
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
                value={answers[index] ?? ""}
                onChange={(event) =>
                  setAnswers((current) =>
                    current.map((value, position) =>
                      position === index ? event.target.value : value,
                    ),
                  )
                }
                className="resize-none text-base"
              />
            </div>
          );
        })}
        <p role="status" aria-live="polite" className={`min-h-5 text-sm font-medium ${tone}`}>
          {message}
        </p>
        <Button type="submit" size="lg" className="w-full" disabled={blocked || mutation.isPending}>
          Send feedback
        </Button>
      </form>
    </div>
  );
}
