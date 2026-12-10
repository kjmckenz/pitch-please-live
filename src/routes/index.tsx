import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, type ErrorComponentProps } from "@tanstack/react-router";

import { Brand } from "@/components/Brand";
import { Button } from "@/components/ui/button";
import { fetchEvents } from "@/lib/public.functions";

const DESCRIPTION =
  "Send short, anonymous feedback to the pitch that is live right now. The pitcher sees it while still on stage.";

const eventsQuery = queryOptions({ queryKey: ["events"], queryFn: () => fetchEvents() });

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(eventsQuery),
  head: () => ({
    meta: [
      { title: "Pitch Live — give feedback on the live pitch" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Pitch Live — give feedback on the live pitch" },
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

function Index() {
  const { data: events } = useSuspenseQuery(eventsQuery);
  return (
    <div
      className="flex min-h-screen flex-col bg-background"
      style={{ backgroundImage: "var(--spotlight)" }}
    >
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between px-5 py-5">
        <Brand />
        <Link to="/host" className="text-sm text-muted-foreground underline">
          Host panel
        </Link>
      </header>

      <main className="mx-auto w-full max-w-3xl grow px-5 pt-10 pb-20 sm:pt-20">
        <h1 className="text-4xl font-extrabold leading-[1.05] sm:text-6xl">
          Give feedback on the <span className="text-primary">live pitch</span>.
        </h1>
        <p className="mt-4 max-w-xl text-lg text-muted-foreground">
          Three short questions, fully anonymous. The pitcher sees your notes while still on
          stage.
        </p>

        {events.length === 0 ? (
          <p className="mt-10 text-muted-foreground">No events are scheduled yet.</p>
        ) : (
          <ul className="mt-10 space-y-3">
            {events.map((event) => (
              <li
                key={event.slug}
                className="grid gap-4 rounded-2xl border border-border bg-card p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
              >
                <div className="min-w-0">
                  <h2 className="text-lg font-bold leading-snug">{event.title}</h2>
                  <Link
                    to="/events/$slug"
                    params={{ slug: event.slug }}
                    className="mt-1 inline-block text-sm text-muted-foreground underline"
                  >
                    Event details and registration
                  </Link>
                </div>
                <Button asChild size="lg">
                  <Link to="/live/$slug" params={{ slug: event.slug }}>
                    Give feedback
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
