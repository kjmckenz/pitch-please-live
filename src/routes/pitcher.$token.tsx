import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound, type ErrorComponentProps } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";

import { fetchPitcherScreen, refreshPrompts } from "@/lib/public.functions";

const REFRESH_MS = 4000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const screenQuery = (token: string) =>
  queryOptions({
    queryKey: ["pitcher-screen", token],
    queryFn: async () => {
      if (!UUID.test(token)) throw notFound();
      const screen = await fetchPitcherScreen({ data: { token } });
      if (!screen) throw notFound();
      return screen;
    },
  });

export const Route = createFileRoute("/pitcher/$token")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(screenQuery(params.token)),
  head: () => ({
    meta: [{ title: "Your live prompts — Pitch Live" }, { name: "robots", content: "noindex" }],
  }),
  component: PitcherScreen,
  notFoundComponent: () => (
    <Problem text="This link isn’t valid. Use the private link you got when you submitted your pitch, or ask the host for it." />
  ),
  errorComponent: ({ error }: ErrorComponentProps) => <Problem text={error instanceof Error ? error.message : "Please reload the page."} />,
});

function Problem({ text }: { text: string }) {
  return (
    <div className="mx-auto max-w-xl px-5 py-20 text-center">
      <h1 className="text-3xl font-extrabold">Live screen unavailable</h1>
      <p className="mt-3 text-muted-foreground">{text}</p>
    </div>
  );
}

function Centered({ title, text }: { title: string; text: string }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-background px-8 text-center">
      <h1 className="text-[clamp(2.5rem,7vw,5rem)] font-extrabold leading-[1.05]">{title}</h1>
      <p className="mt-6 max-w-3xl text-[clamp(1.25rem,3vw,2rem)] leading-snug text-muted-foreground">
        {text}
      </p>
    </main>
  );
}

function PitcherScreen() {
  const { token } = Route.useParams();
  const { data } = useSuspenseQuery({ ...screenQuery(token), refetchInterval: REFRESH_MS });
  const { pitch, prompts, noteCount, refreshDue } = data;

  const queryClient = useQueryClient();
  const refresh = useServerFn(refreshPrompts);
  const { mutate, isPending } = useMutation({
    mutationFn: () => refresh({ data: { token } }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["pitcher-screen", token] }),
  });
  // The server says when the prompts are out of date; this screen then asks for a rewrite.
  useEffect(() => {
    if (refreshDue && !isPending) mutate();
  }, [refreshDue, isPending, mutate]);

  if (pitch.status === "ended") {
    const firstName = data.pitcherName.trim().split(/\s+/)[0] ?? "";
    return (
      <Centered
        title={firstName ? `Thank you, ${firstName}.` : "Thank you."}
        text="Check your email after the event for your summarized feedback."
      />
    );
  }
  if (pitch.status === "rejected") {
    return <Centered title={pitch.title} text="The host has not selected this pitch for the event." />;
  }
  if (pitch.status !== "live") {
    return (
      <Centered
        title={pitch.title}
        text={
          pitch.status === "approved"
            ? "You’re in the running order. Keep this screen open: your prompts appear here once the host puts you live."
            : "The host is reviewing your pitch."
        }
      />
    );
  }

  const [first, ...rest] = prompts;
  return (
    <main className="flex min-h-dvh flex-col bg-background px-8 py-6">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 text-base text-muted-foreground">
        <p className="flex min-w-0 items-center gap-3">
          <span className="flex shrink-0 items-center gap-2 font-bold uppercase tracking-widest text-live">
            <span className="size-3 rounded-full bg-live" aria-hidden="true" />
            Live
          </span>
          <span className="truncate">{pitch.title}</span>
        </p>
        <p className="shrink-0 tabular-nums">
          {noteCount} {noteCount === 1 ? "note" : "notes"}
        </p>
      </header>

      <section
        aria-live="polite"
        aria-label="Prompts from the audience"
        className="flex flex-1 flex-col justify-center py-6"
      >
        {first === undefined ? (
          <p className="text-[clamp(2rem,5vw,3.5rem)] font-bold leading-tight text-muted-foreground">
            {noteCount === 0 ? "Waiting for the room." : "Reading the room…"}
          </p>
        ) : (
          <ol className="space-y-[4vh]">
            <li
              key={first}
              className="animate-in fade-in slide-in-from-bottom-4 font-display text-[clamp(2.75rem,7.5vw,5.75rem)] font-extrabold leading-[1.05] tracking-tight text-primary duration-500"
            >
              {first}
            </li>
            {rest.map((prompt) => (
              <li
                key={prompt}
                className="animate-in fade-in slide-in-from-bottom-4 font-display text-[clamp(1.75rem,4.5vw,3.25rem)] font-bold leading-[1.1] duration-500"
              >
                {prompt}
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
  );
}
