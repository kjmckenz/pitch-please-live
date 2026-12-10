import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, type ErrorComponentProps } from "@tanstack/react-router";
import { CalendarDays, MapPin } from "lucide-react";

import { Brand } from "@/components/Brand";
import { PracticeFeedback } from "@/components/PracticeFeedback";
import { formatEventDate } from "@/lib/format";
import { fetchEvents } from "@/lib/public.functions";

const DESCRIPTION =
  "Run a pitch event where the audience scans one QR code and sends short, anonymous feedback the pitcher sees while still on stage.";

const eventsQuery = queryOptions({ queryKey: ["events"], queryFn: () => fetchEvents() });

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(eventsQuery),
  head: () => ({
    meta: [
      { title: "Pitch Live — live audience feedback for pitch events" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Pitch Live — live audience feedback for pitch events" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
  notFoundComponent: () => <p className="p-10 text-center">Page not found.</p>,
  errorComponent: ({ error }: ErrorComponentProps) => (
    <p role="alert" className="p-10 text-center text-destructive">
      {error instanceof Error ? error.message : "This page didn’t load. Please reload."}
    </p>
  ),
});

const STEPS = [
  {
    title: "Register",
    text: "People join an event as a pitcher or as an audience member. Pitchers add their name and one pitch; the audience stays anonymous.",
  },
  {
    title: "Review",
    text: "The host sets how many pitches the event takes, approves them and puts them in a running order.",
  },
  {
    title: "Go live",
    text: "One QR code for the whole event. Whoever is live gets the feedback; when the host ends the pitch, the form shows “Pitch closed”.",
  },
  {
    title: "Act on it",
    text: "The pitcher's own screen refreshes every few seconds. Unkind notes wait for a moderator's thumbs up or down first.",
  },
];

function Index() {
  const { data: events } = useSuspenseQuery(eventsQuery);
  return (
    <div className="min-h-screen bg-background" style={{ backgroundImage: "var(--spotlight)" }}>
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Brand />
        <Link to="/host" className="text-sm font-medium text-muted-foreground underline">
          Host panel
        </Link>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-20">
        <section className="grid gap-10 pt-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start lg:pt-16">
          <div>
            <h1 className="text-4xl font-extrabold leading-[1.05] sm:text-6xl">
              Feedback while the pitch is <span className="text-primary">still happening</span>.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted-foreground">
              The audience scans one QR code and answers three short questions. The pitcher sees the
              notes on their own screen and can respond on the spot.
            </p>

            <h2 className="mt-10 text-2xl font-bold">Events</h2>
            {events.length === 0 ? (
              <p className="mt-3 text-muted-foreground">No events are scheduled yet.</p>
            ) : (
              <ul className="mt-4 max-w-xl space-y-4">
                {events.map((event) => (
                  <li key={event.slug}>
                    <Link
                      to="/events/$slug"
                      params={{ slug: event.slug }}
                      className="block rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary"
                    >
                      <h3 className="text-xl font-bold leading-snug">{event.title}</h3>
                      <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                        <li className="flex items-start gap-2">
                          <CalendarDays
                            className="mt-0.5 size-4 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                          {formatEventDate(event.startsAt, event.endsAt)}
                        </li>
                        {event.location && (
                          <li className="flex items-start gap-2">
                            <MapPin
                              className="mt-0.5 size-4 shrink-0 text-primary"
                              aria-hidden="true"
                            />
                            {event.location}
                          </li>
                        )}
                      </ul>
                      <p className="mt-3 text-sm font-semibold text-primary">
                        {event.registrationOpen
                          ? "Register to pitch or attend →"
                          : "Registration opens soon →"}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h2 className="text-2xl font-bold">Try the audience form</h2>
            <p className="mt-1 mb-4 text-sm text-muted-foreground">
              A practice run with the real rules. Nothing you type here is saved.
            </p>
            <PracticeFeedback />
          </div>
        </section>

        <section className="mt-20">
          <h2 className="text-3xl font-bold">How an event runs</h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, index) => (
              <li key={step.title} className="rounded-2xl border border-border bg-card p-5">
                <p className="font-display text-3xl font-extrabold text-primary">{index + 1}</p>
                <h3 className="mt-2 text-lg font-bold">{step.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </div>
  );
}
