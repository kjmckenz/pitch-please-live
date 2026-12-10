import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  EyeOff,
  QrCode,
  ThumbsDown,
  ThumbsUp,
  Undo2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { EventForm } from "@/components/EventForm";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { formatClock, formatEventDate } from "@/lib/format";
import {
  getEventPanel,
  moderateStaffFeedback,
  moveHostPitch,
  reviewHostPitch,
  startPitch,
  stopPitch,
  updateHostEvent,
} from "@/lib/host.functions";
import { STAGE_LABELS, type Stage } from "@/lib/schemas";

export const Route = createFileRoute("/_authenticated/host/$eventId")({
  head: () => ({
    meta: [{ title: "Event control panel — Pitch Live" }, { name: "robots", content: "noindex" }],
  }),
  component: ControlPanel,
});

const REFRESH_MS = 4000;

type Panel = NonNullable<Awaited<ReturnType<typeof getEventPanel>>>;
type Pitch = Panel["pitches"][number];
type Feedback = Panel["feedback"][number];

function ControlPanel() {
  const { eventId } = Route.useParams();
  const queryClient = useQueryClient();
  const loadPanel = useServerFn(getEventPanel);
  const panel = useQuery({
    queryKey: ["panel", eventId],
    queryFn: () => loadPanel({ data: { eventId } }),
    refetchInterval: REFRESH_MS,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["panel", eventId] });
  const options = {
    onSuccess: refresh,
    onError: (error: Error) => {
      toast.error(error.message);
    },
  };
  const review = useMutation({ mutationFn: useServerFn(reviewHostPitch), ...options });
  const move = useMutation({ mutationFn: useServerFn(moveHostPitch), ...options });
  const start = useMutation({ mutationFn: useServerFn(startPitch), ...options });
  const stop = useMutation({ mutationFn: useServerFn(stopPitch), ...options });
  const moderate = useMutation({ mutationFn: useServerFn(moderateStaffFeedback), ...options });
  const busy =
    review.isPending || move.isPending || start.isPending || stop.isPending || moderate.isPending;

  if (panel.isPending) {
    return <p className="mx-auto max-w-6xl px-5 py-10 text-muted-foreground">Loading…</p>;
  }
  if (panel.isError) {
    return (
      <p role="alert" className="mx-auto max-w-6xl px-5 py-10 text-destructive">
        {panel.error.message}
      </p>
    );
  }
  if (panel.data === null) {
    return (
      <main className="mx-auto max-w-6xl px-5 py-10">
        <p className="text-muted-foreground">This event doesn’t exist any more.</p>
        <Link to="/host" className="mt-3 inline-block text-primary underline">
          Back to your events
        </Link>
      </main>
    );
  }

  const { event, pitches, feedback, isHost, audienceCount } = panel.data;
  const waiting = pitches.filter((pitch) => pitch.status === "submitted");
  const rejected = pitches.filter((pitch) => pitch.status === "rejected");
  const lineup = pitches.filter(
    (pitch) => pitch.status === "approved" || pitch.status === "live" || pitch.status === "ended",
  );
  const live = lineup.find((pitch) => pitch.status === "live");
  const queue = feedback.filter((item) => item.status === "pending");
  const reviewed = feedback.filter((item) => item.status !== "pending");
  const titleOf = (pitchId: string) =>
    pitches.find((pitch) => pitch.id === pitchId)?.title ?? "Pitch";
  const countFor = (pitchId: string) => feedback.filter((item) => item.pitchId === pitchId).length;
  const spotsTaken = pitches.length - rejected.length;

  return (
    <main className="mx-auto max-w-6xl px-5 py-8">
      <Link to="/host" className="text-sm text-muted-foreground underline">
        ← Your events
      </Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 max-w-3xl">
          <h1 className="text-2xl font-extrabold leading-tight sm:text-3xl">{event.title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {formatEventDate(event.startsAt, event.endsAt)}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <Badge variant={event.registrationOpen ? "default" : "secondary"}>
              {event.registrationOpen ? "Registration open" : "Registration closed"}
            </Badge>
            <span className="text-muted-foreground">
              {spotsTaken} of {event.maxPitches} pitch spots taken · {audienceCount} audience
              members
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link to="/qr/$slug" params={{ slug: event.slug }} target="_blank">
              <QrCode aria-hidden="true" /> Full-screen QR code
            </Link>
          </Button>
          <Button asChild variant="secondary">
            <Link to="/events/$slug" params={{ slug: event.slug }} target="_blank">
              Registration page
            </Link>
          </Button>
          {isHost && <EditEvent event={event} onSaved={refresh} />}
        </div>
      </div>

      <section className="mt-8 rounded-2xl border border-border bg-card p-5">
        {live ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-2 text-sm font-semibold text-live">
                <span className="size-2.5 animate-pulse rounded-full bg-live" aria-hidden="true" />
                Live now
              </p>
              <p className="mt-1 text-xl font-bold">{live.title}</p>
              <p className="text-sm text-muted-foreground">
                {live.pitcherName} · {countFor(live.id)} notes so far
              </p>
            </div>
            {isHost && (
              <Button
                variant="destructive"
                size="lg"
                disabled={busy}
                onClick={() => stop.mutate({ data: { pitchId: live.id } })}
              >
                End pitch
              </Button>
            )}
          </div>
        ) : (
          <p className="text-muted-foreground">
            No pitch is live. The audience sees a waiting screen until you press Go live.
          </p>
        )}
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="space-y-8">
          <section>
            <h2 className="text-xl font-bold">Running order</h2>
            {lineup.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">
                Approved pitches appear here in the order they’ll present.
              </p>
            ) : (
              <ol className="mt-3 space-y-3">
                {lineup.map((pitch, index) => (
                  <li
                    key={pitch.id}
                    className={`rounded-2xl border bg-card p-4 ${pitch.status === "live" ? "border-live" : "border-border"}`}
                  >
                    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center">
                      <p className="font-display text-2xl font-extrabold text-primary">
                        {index + 1}
                      </p>
                      <div className="min-w-0">
                        <p className="font-bold">{pitch.title}</p>
                        <p className="text-sm text-muted-foreground">
                          {pitch.pitcherName} · {statusLabel(pitch.status)} · {countFor(pitch.id)}{" "}
                          notes
                        </p>
                      </div>
                      {isHost && (
                        <div className="col-span-2 flex flex-wrap items-center gap-2 sm:col-span-1">
                          {pitch.status === "approved" && (
                            <Button
                              disabled={busy}
                              onClick={() => start.mutate({ data: { pitchId: pitch.id } })}
                            >
                              Go live
                            </Button>
                          )}
                          {pitch.status === "ended" && (
                            <Button
                              variant="secondary"
                              disabled={busy}
                              onClick={() => start.mutate({ data: { pitchId: pitch.id } })}
                            >
                              Go live again
                            </Button>
                          )}
                          {pitch.status === "live" && (
                            <Button
                              variant="destructive"
                              disabled={busy}
                              onClick={() => stop.mutate({ data: { pitchId: pitch.id } })}
                            >
                              End
                            </Button>
                          )}
                          <Button
                            variant="secondary"
                            size="icon"
                            aria-label={`Move ${pitch.title} up`}
                            disabled={busy || index === 0}
                            onClick={() =>
                              move.mutate({ data: { pitchId: pitch.id, direction: "up" } })
                            }
                          >
                            <ArrowUp aria-hidden="true" />
                          </Button>
                          <Button
                            variant="secondary"
                            size="icon"
                            aria-label={`Move ${pitch.title} down`}
                            disabled={busy || index === lineup.length - 1}
                            onClick={() =>
                              move.mutate({ data: { pitchId: pitch.id, direction: "down" } })
                            }
                          >
                            <ArrowDown aria-hidden="true" />
                          </Button>
                        </div>
                      )}
                    </div>
                    <PitchDetails pitch={pitch} isHost={isHost} />
                    {isHost && pitch.status === "approved" && (
                      <Button
                        variant="link"
                        size="sm"
                        className="mt-1 h-auto p-0 text-muted-foreground"
                        disabled={busy}
                        onClick={() =>
                          review.mutate({ data: { pitchId: pitch.id, decision: "reject" } })
                        }
                      >
                        Remove from running order
                      </Button>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section>
            <h2 className="text-xl font-bold">Waiting for your review ({waiting.length})</h2>
            {waiting.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">No new pitch submissions.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {waiting.map((pitch) => (
                  <li key={pitch.id} className="rounded-2xl border border-border bg-card p-4">
                    <p className="font-bold">{pitch.title}</p>
                    <p className="text-sm text-muted-foreground">{pitch.pitcherName}</p>
                    <PitchDetails pitch={pitch} isHost={isHost} open />
                    {isHost && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          disabled={busy}
                          onClick={() =>
                            review.mutate({ data: { pitchId: pitch.id, decision: "approve" } })
                          }
                        >
                          Approve
                        </Button>
                        <Button
                          variant="secondary"
                          disabled={busy}
                          onClick={() =>
                            review.mutate({ data: { pitchId: pitch.id, decision: "reject" } })
                          }
                        >
                          Decline
                        </Button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {rejected.length > 0 && (
            <section>
              <h2 className="text-xl font-bold">Declined ({rejected.length})</h2>
              <ul className="mt-3 space-y-2">
                {rejected.map((pitch) => (
                  <li
                    key={pitch.id}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-card px-4 py-3"
                  >
                    <p className="min-w-0 truncate text-sm">
                      {pitch.title}{" "}
                      <span className="text-muted-foreground">· {pitch.pitcherName}</span>
                    </p>
                    {isHost && (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          review.mutate({ data: { pitchId: pitch.id, decision: "approve" } })
                        }
                      >
                        Approve after all
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="space-y-8">
          <section>
            <h2 className="text-xl font-bold">Moderation queue ({queue.length})</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Notes flagged for tone. The pitcher sees one only after a thumbs up.
            </p>
            <ul className="mt-3 space-y-3">
              {queue.map((item) => (
                <li key={item.id} className="rounded-2xl border border-primary/50 bg-card p-4">
                  <FeedbackBody item={item} pitchTitle={titleOf(item.pitchId)} />
                  <div className="mt-3 flex gap-2">
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        moderate.mutate({ data: { feedbackId: item.id, decision: "show" } })
                      }
                    >
                      <ThumbsUp aria-hidden="true" /> Show to pitcher
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busy}
                      onClick={() =>
                        moderate.mutate({ data: { feedbackId: item.id, decision: "hide" } })
                      }
                    >
                      <ThumbsDown aria-hidden="true" /> Keep hidden
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold">All feedback ({reviewed.length})</h2>
            {reviewed.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">
                Notes from the audience appear here as they come in.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {reviewed.map((item) => (
                  <li
                    key={item.id}
                    className={`rounded-2xl border border-border bg-card p-4 ${item.status === "hidden" ? "opacity-60" : ""}`}
                  >
                    <FeedbackBody item={item} pitchTitle={titleOf(item.pitchId)} />
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {item.status === "hidden" ? (
                        <>
                          <Badge variant="secondary">Hidden from pitcher</Badge>
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={busy}
                            onClick={() =>
                              moderate.mutate({ data: { feedbackId: item.id, decision: "show" } })
                            }
                          >
                            <Undo2 aria-hidden="true" /> Show again
                          </Button>
                        </>
                      ) : (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={busy}
                          onClick={() =>
                            moderate.mutate({ data: { feedbackId: item.id, decision: "hide" } })
                          }
                        >
                          <EyeOff aria-hidden="true" /> Hide
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}

function statusLabel(status: Pitch["status"]): string {
  switch (status) {
    case "approved":
      return "Up next";
    case "live":
      return "Live now";
    case "ended":
      return "Finished";
    case "rejected":
      return "Declined";
    default:
      return "Waiting for review";
  }
}

function FeedbackBody({ item, pitchTitle }: { item: Feedback; pitchTitle: string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">
        {pitchTitle} · {formatClock(item.createdAt)}
        {item.wasFlagged ? " · flagged for tone" : ""}
      </p>
      <dl className="mt-2 space-y-2">
        {item.answers.map((answer) => (
          <div key={answer.question}>
            <dt className="text-xs font-medium text-muted-foreground">{answer.question}</dt>
            <dd className="text-sm">{answer.answer}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function PitchDetails({ pitch, isHost, open }: { pitch: Pitch; isHost: boolean; open?: boolean }) {
  async function copyLink() {
    if (!pitch.pitcherToken) return;
    const url = `${window.location.origin}/pitcher/${pitch.pitcherToken}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Pitcher's live-screen link copied");
    } catch {
      toast.message(url);
    }
  }
  const stage = STAGE_LABELS[pitch.stage as Stage] ?? pitch.stage;
  return (
    <details className="mt-3 text-sm" open={open === true}>
      <summary className="cursor-pointer text-muted-foreground">Pitch details</summary>
      <dl className="mt-2 space-y-2">
        <Detail label="Summary" value={pitch.summary} />
        <Detail label="Problem" value={pitch.problem} />
        <Detail label="Solution" value={pitch.solution} />
        <Detail label="Stage" value={stage} />
        <Detail label="Feedback wanted" value={pitch.feedbackWanted} />
        <Detail label="Link" value={pitch.link ?? ""} />
        {isHost && <Detail label="Email" value={pitch.pitcherEmail} />}
      </dl>
      {isHost && pitch.pitcherToken && (
        <Button variant="secondary" size="sm" className="mt-3" onClick={() => void copyLink()}>
          <Copy aria-hidden="true" /> Copy pitcher’s live-screen link
        </Button>
      )}
    </details>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="break-words">{value}</dd>
    </div>
  );
}

function EditEvent({ event, onSaved }: { event: Panel["event"]; onSaved: () => unknown }) {
  const [open, setOpen] = useState(false);
  const save = useMutation({
    mutationFn: useServerFn(updateHostEvent),
    onSuccess: () => {
      setOpen(false);
      toast.success("Event saved");
      void onSaved();
    },
    onError: (error) => toast.error(error.message),
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary">Edit event</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit event</DialogTitle>
          <DialogDescription>
            Set the maximum number of pitches and open or close registration here.
          </DialogDescription>
        </DialogHeader>
        <EventForm
          initial={{
            title: event.title,
            description: event.description,
            startsAt: event.startsAt,
            endsAt: event.endsAt,
            location: event.location,
            lumaUrl: event.lumaUrl,
            maxPitches: event.maxPitches,
            registrationOpen: event.registrationOpen,
          }}
          submitLabel="Save event"
          pending={save.isPending}
          onSubmit={(values) => save.mutate({ data: { eventId: event.id, event: values } })}
        />
      </DialogContent>
    </Dialog>
  );
}
